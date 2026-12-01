const {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} = require("@firebase/rules-unit-testing");
const { test, before, after, beforeEach } = require("node:test");
const fs = require("node:fs");

let testEnv;
const PROJECT_ID = process.env.GCP_PROJECT || "demo-no-project";
const ALICE_UID = "alice_ovidsi_123";
const BOB_UID = "bob_ovidsi_456";
const ADMIN_UID = "admin_ovidsi_001";

const [emulatorHost, emulatorPortStr] = (
  process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8085"
).split(":");
const emulatorPort = parseInt(emulatorPortStr, 10);

function validInvitationPayload(uid, overrides = {}) {
  const past = new Date(Date.now() - 2000);
  return {
    userId: uid,
    templateId: "ayodhya_mandir_classic",
    templateTier: "free",
    paid: false,
    slug: "ananya-rohan",
    hostSide: "both",
    brideName: "Ananya",
    groomName: "Rohan",
    familyBlessing: "With the blessings of Smt. Meera & Shri Rajesh Sharma",
    weddingDateMillis: Date.now() + 86400000 * 30,
    weddingDateLabel: "18 December 2026",
    openingStyle: "doors",
    primaryVenueName: "City Palace Courtyard, Udaipur",
    primaryVenueMapQuery: "City Palace, Udaipur, Rajasthan",
    welcomeMessage: "Join us as we celebrate two hearts becoming one.",
    wardrobeGuide: "Pastels for Haldi, Royal Ethnic for Wedding",
    nearbyPlaces: "Lake Pichola, Fateh Sagar, Sajjangarh Fort",
    videoLink: "https://youtube.com/watch?v=example",
    showCountdown: true,
    showScratchDate: true,
    showRsvpSection: true,
    events: [
      {
        title: "Haldi & Mehendi",
        dateLabel: "17 Dec 2026",
        timeLabel: "11:00 AM",
        venue: "Marigold Lawn",
        dressCode: "Sunshine Yellow",
        mapQuery: "City Palace, Udaipur",
      },
    ],
    createdAt: past,
    updatedAt: past,
    ...overrides,
  };
}

before(async () => {
  const rules = fs.readFileSync("./firestore.rules", "utf8");
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules,
      host: emulatorHost,
      port: emulatorPort,
    },
  });
});

after(async () => {
  if (testEnv) {
    await testEnv.cleanup();
  }
});

beforeEach(async () => {
  if (testEnv) {
    await testEnv.clearFirestore();
  }
});

test("Unauthenticated users cannot read or write any collection", async () => {
  const unauthDb = testEnv.unauthenticatedContext().firestore();
  await assertFails(unauthDb.collection("users").doc(ALICE_UID).get());
  await assertFails(unauthDb.collection("templates").get());
  await assertFails(unauthDb.collection("published_sites").doc("ananya-rohan").get());
});

test("Admin Studio templates: verified admin can publish, non-admin and unverified email are rejected", async () => {
  const adminDb = testEnv
    .authenticatedContext(ADMIN_UID, {
      email: "aasheesh333@gmail.com",
      email_verified: true,
    })
    .firestore();
  const spoofAdminDb = testEnv
    .authenticatedContext("spoof_uid", {
      email: "aasheesh333@gmail.com",
      email_verified: false,
    })
    .firestore();
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const past = new Date(Date.now() - 1000);

  const tplPayload = {
    name: "Kashi Heritage Royale",
    subtitle: "Gilded ghat arch with diya starlight",
    culture: "SACRED_TEMPLE",
    tier: "pro",
    artworkKey: "royal_indian",
    primaryHex: "#5C1124",
    accentHex: "#D4A446",
    surfaceHex: "#FAF6F0",
    openingStyle: "doors",
    ambientEffect: "petals",
    fontStyle: "cinzel",
    createdBy: ADMIN_UID,
    createdAt: past,
  };

  // Unverified email spoofing admin MUST fail
  await assertFails(
    spoofAdminDb
      .collection("templates")
      .doc("kashi_royale")
      .set({ ...tplPayload, createdBy: "spoof_uid" })
  );

  // Regular user cannot create templates
  await assertFails(
    aliceDb
      .collection("templates")
      .doc("kashi_royale")
      .set({ ...tplPayload, createdBy: ALICE_UID })
  );

  // Verified admin creates template cleanly
  await assertSucceeds(
    adminDb.collection("templates").doc("kashi_royale").set(tplPayload)
  );

  // Any signed-in user can read dynamic templates
  await assertSucceeds(aliceDb.collection("templates").get());
});

test("PublishedSite (<slug>.ovidsi.com): Free user forced watermarkEnabled=true, Pro user allowed watermarkEnabled=false", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const past = new Date(Date.now() - 2000);

  // Seed Alice as Standard (non-Pro) account
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await ctx.firestore().collection("users").doc(ALICE_UID).set({
      userId: ALICE_UID,
      displayName: "Alice",
      email: "alice@example.com",
      proActive: false,
      unlockedTemplateIds: [],
      createdAt: past,
      updatedAt: past,
    });
  });

  const baseSite = {
    userId: ALICE_UID,
    slug: "ananya-rohan",
    liveUrl: "https://ananya-rohan.ovidsi.com",
    invitationId: "",
    templateId: "ayodhya_mandir_classic",
    templateName: "Sacred Mandir Classic",
    brideName: "Ananya",
    groomName: "Rohan",
    weddingDateLabel: "18 December 2026",
    primaryVenueName: "City Palace, Udaipur",
    watermarkEnabled: true,
    deployedAt: past,
  };

  // Free user trying to bypass watermark MUST FAIL
  await assertFails(
    aliceDb
      .collection("published_sites")
      .doc("ananya-rohan")
      .set({ ...baseSite, watermarkEnabled: false })
  );

  // Free user deploying with watermarkEnabled: true SUCCEEDS
  await assertSucceeds(
    aliceDb.collection("published_sites").doc("ananya-rohan").set(baseSite)
  );

  // Owner filtered list query SUCCEEDS; unfiltered list query FAILS
  await assertSucceeds(
    aliceDb.collection("published_sites").where("userId", "==", ALICE_UID).get()
  );
  await assertFails(aliceDb.collection("published_sites").get());

  // Simulate Razorpay backend granting proActive = true
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await ctx.firestore().collection("users").doc(ALICE_UID).update({
      proActive: true,
    });
  });

  // Now Pro user updating to watermarkEnabled: false SUCCEEDS
  await assertSucceeds(
    aliceDb.collection("published_sites").doc("ananya-rohan").update({
      watermarkEnabled: false,
      deployedAt: new Date(Date.now() - 500),
    })
  );

  // Cross-user Bob cannot overwrite Alice's deployed slug
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  await assertFails(
    bobDb.collection("published_sites").doc("ananya-rohan").update({
      brideName: "Hijacked",
      deployedAt: new Date(Date.now() - 500),
    })
  );
});

test("UserAccount & WeddingInvitation: server-owned paid/proActive locks and full CRUD parity", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const past = new Date(Date.now() - 5000);

  await assertSucceeds(
    aliceDb.collection("users").doc(ALICE_UID).set({
      userId: ALICE_UID,
      displayName: "Alice",
      email: "alice@example.com",
      proActive: false,
      unlockedTemplateIds: [],
      createdAt: past,
      updatedAt: past,
    })
  );

  // Self-granting Pro fails
  await assertFails(
    aliceDb.collection("users").doc(ALICE_UID).update({
      proActive: true,
      updatedAt: new Date(Date.now() - 1000),
    })
  );

  // Creating invitation with paid=false succeeds
  await assertSucceeds(
    aliceDb
      .collection("users")
      .doc(ALICE_UID)
      .collection("invitations")
      .doc("inv_1")
      .set(validInvitationPayload(ALICE_UID))
  );

  // Flipping paid=true fails
  await assertFails(
    aliceDb
      .collection("users")
      .doc(ALICE_UID)
      .collection("invitations")
      .doc("inv_1")
      .update({ paid: true, updatedAt: new Date(Date.now() - 1000) })
  );

  // Updating new wedding fields succeeds
  await assertSucceeds(
    aliceDb
      .collection("users")
      .doc(ALICE_UID)
      .collection("invitations")
      .doc("inv_1")
      .update({
        slug: "ananya-weds-rohan",
        hostSide: "bride",
        wardrobeGuide: "Ivory & Gold Silk",
        updatedAt: new Date(Date.now() - 1000),
      })
  );
});
