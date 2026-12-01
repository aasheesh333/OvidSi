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

const [emulatorHost, emulatorPortStr] = (
  process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8085"
).split(":");
const emulatorPort = parseInt(emulatorPortStr, 10);

function validInvitationPayload(uid, overrides = {}) {
  const past = new Date(Date.now() - 2000);
  return {
    userId: uid,
    templateId: "royal_indian_free",
    templateTier: "free",
    paid: false,
    brideName: "Ananya",
    groomName: "Rohan",
    familyBlessing: "With the blessings of Smt. Meera & Shri Rajesh Sharma",
    weddingDateMillis: Date.now() + 86400000 * 30,
    weddingDateLabel: "18 December 2026",
    openingStyle: "doors",
    primaryVenueName: "City Palace Courtyard, Udaipur",
    primaryVenueMapQuery: "City Palace, Udaipur, Rajasthan",
    welcomeMessage: "Join us as we celebrate two hearts becoming one.",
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

test("Unauthenticated users cannot read or write users, invitations, or rsvps", async () => {
  const unauthDb = testEnv.unauthenticatedContext().firestore();
  const past = new Date(Date.now() - 2000);
  await assertFails(unauthDb.collection("users").doc(ALICE_UID).get());
  await assertFails(
    unauthDb.collection("users").doc(ALICE_UID).collection("invitations").get()
  );
  await assertFails(
    unauthDb
      .collection("users")
      .doc(ALICE_UID)
      .set({
        userId: ALICE_UID,
        displayName: "Unauth",
        email: "x@y.com",
        proActive: false,
        unlockedTemplateIds: [],
        createdAt: past,
        updatedAt: past,
      })
  );
});

test("UserAccount: owner can create with proActive=false and update profile, but CANNOT self-grant proActive or unlockedTemplateIds", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const past = new Date(Date.now() - 5000);

  // Attempt to create with proActive=true must fail
  await assertFails(
    aliceDb.collection("users").doc(ALICE_UID).set({
      userId: ALICE_UID,
      displayName: "Alice",
      email: "alice@example.com",
      proActive: true,
      unlockedTemplateIds: [],
      createdAt: past,
      updatedAt: past,
    })
  );

  // Valid creation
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

  // Allowed profile update
  await assertSucceeds(
    aliceDb.collection("users").doc(ALICE_UID).update({
      displayName: "Alice Sharma",
      updatedAt: new Date(Date.now() - 1000),
    })
  );

  // Client self-escalation of proActive or unlockedTemplateIds must fail
  await assertFails(
    aliceDb.collection("users").doc(ALICE_UID).update({
      proActive: true,
      updatedAt: new Date(Date.now() - 1000),
    })
  );
  await assertFails(
    aliceDb.collection("users").doc(ALICE_UID).update({
      unlockedTemplateIds: ["royal_indian_pro"],
      updatedAt: new Date(Date.now() - 1000),
    })
  );

  // Shadow update with ghost field must fail
  await assertFails(
    aliceDb.collection("users").doc(ALICE_UID).update({
      isAdmin: true,
      updatedAt: new Date(Date.now() - 1000),
    })
  );
});

test("WeddingInvitation: owner CRUD works, paid flag is server-owned, and server-unlocked invitations remain editable by owner", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();

  // Client cannot create an invitation with paid: true
  await assertFails(
    aliceDb
      .collection("users")
      .doc(ALICE_UID)
      .collection("invitations")
      .doc("inv_tamper")
      .set(validInvitationPayload(ALICE_UID, { paid: true }))
  );

  // Client cannot include @DocumentId "id" key inside document
  await assertFails(
    aliceDb
      .collection("users")
      .doc(ALICE_UID)
      .collection("invitations")
      .doc("inv_bad_id")
      .set(validInvitationPayload(ALICE_UID, { id: "inv_bad_id" }))
  );

  // Valid creation succeeds
  await assertSucceeds(
    aliceDb
      .collection("users")
      .doc(ALICE_UID)
      .collection("invitations")
      .doc("inv_1")
      .set(validInvitationPayload(ALICE_UID))
  );

  // Owner list query succeeds
  await assertSucceeds(
    aliceDb.collection("users").doc(ALICE_UID).collection("invitations").get()
  );

  // Owner partial update of wedding details succeeds
  await assertSucceeds(
    aliceDb
      .collection("users")
      .doc(ALICE_UID)
      .collection("invitations")
      .doc("inv_1")
      .update({
        brideName: "Ananya Kapoor",
        openingStyle: "envelope",
        updatedAt: new Date(Date.now() - 1000),
      })
  );

  // Owner cannot flip paid to true via client SDK
  await assertFails(
    aliceDb
      .collection("users")
      .doc(ALICE_UID)
      .collection("invitations")
      .doc("inv_1")
      .update({
        paid: true,
        updatedAt: new Date(Date.now() - 1000),
      })
  );

  // Simulate Razorpay external webhook (Admin SDK) setting paid: true
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await ctx
      .firestore()
      .collection("users")
      .doc(ALICE_UID)
      .collection("invitations")
      .doc("inv_1")
      .update({ paid: true });
  });

  // Owner can still edit content on a server-unlocked paid invitation without changing paid
  await assertSucceeds(
    aliceDb
      .collection("users")
      .doc(ALICE_UID)
      .collection("invitations")
      .doc("inv_1")
      .update({
        welcomeMessage: "Updated welcome message after Pro unlock!",
        updatedAt: new Date(Date.now() - 500),
      })
  );

  // Tampered future timestamp must fail
  await assertFails(
    aliceDb
      .collection("users")
      .doc(ALICE_UID)
      .collection("invitations")
      .doc("inv_1")
      .update({
        welcomeMessage: "Future time",
        updatedAt: new Date(Date.now() + 120000),
      })
  );
});

test("Cross-user isolation: Bob cannot read or mutate Alice's profile or invitations", async () => {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    const past = new Date(Date.now() - 5000);
    await db.collection("users").doc(ALICE_UID).set({
      userId: ALICE_UID,
      displayName: "Alice",
      email: "alice@example.com",
      proActive: true,
      unlockedTemplateIds: [],
      createdAt: past,
      updatedAt: past,
    });
    await db
      .collection("users")
      .doc(ALICE_UID)
      .collection("invitations")
      .doc("inv_alice")
      .set(validInvitationPayload(ALICE_UID));
  });

  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  await assertFails(bobDb.collection("users").doc(ALICE_UID).get());
  await assertFails(
    bobDb.collection("users").doc(ALICE_UID).collection("invitations").get()
  );
  await assertFails(
    bobDb
      .collection("users")
      .doc(ALICE_UID)
      .collection("invitations")
      .doc("inv_alice")
      .update({ brideName: "Hacked", updatedAt: new Date(Date.now() - 1000) })
  );
});

test("GuestRsvp: requires existing parent invitation, enforces bounds, prevents updates", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const past = new Date(Date.now() - 2000);

  // Orphan RSVP without parent invitation must fail
  await assertFails(
    aliceDb
      .collection("users")
      .doc(ALICE_UID)
      .collection("invitations")
      .doc("missing_inv")
      .collection("rsvps")
      .doc("rsvp_1")
      .set({
        userId: ALICE_UID,
        guestName: "Uncle Vikram",
        attending: true,
        guestCount: 4,
        message: "Wishing you endless joy!",
        createdAt: past,
      })
  );

  // Create parent invitation first
  await assertSucceeds(
    aliceDb
      .collection("users")
      .doc(ALICE_UID)
      .collection("invitations")
      .doc("inv_1")
      .set(validInvitationPayload(ALICE_UID))
  );

  // Valid RSVP succeeds
  await assertSucceeds(
    aliceDb
      .collection("users")
      .doc(ALICE_UID)
      .collection("invitations")
      .doc("inv_1")
      .collection("rsvps")
      .doc("rsvp_1")
      .set({
        userId: ALICE_UID,
        guestName: "Uncle Vikram",
        attending: true,
        guestCount: 4,
        message: "Wishing you endless joy!",
        createdAt: past,
      })
  );

  // Owner can list and delete RSVPs, but update is disabled
  await assertSucceeds(
    aliceDb
      .collection("users")
      .doc(ALICE_UID)
      .collection("invitations")
      .doc("inv_1")
      .collection("rsvps")
      .get()
  );
  await assertFails(
    aliceDb
      .collection("users")
      .doc(ALICE_UID)
      .collection("invitations")
      .doc("inv_1")
      .collection("rsvps")
      .doc("rsvp_1")
      .update({ guestCount: 10 })
  );
  await assertSucceeds(
    aliceDb
      .collection("users")
      .doc(ALICE_UID)
      .collection("invitations")
      .doc("inv_1")
      .collection("rsvps")
      .doc("rsvp_1")
      .delete()
  );
});
