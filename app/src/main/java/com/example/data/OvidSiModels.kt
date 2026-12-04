package com.example.data

import androidx.annotation.DrawableRes
import androidx.annotation.Keep
import com.example.R
import com.google.firebase.Timestamp
import com.google.firebase.firestore.DocumentId
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.IgnoreExtraProperties
import com.google.firebase.firestore.ServerTimestamp

@Keep
@IgnoreExtraProperties
data class UserAccount(
    @DocumentId val id: String = "",
    val userId: String = "",
    val displayName: String = "",
    val email: String = "",
    val proActive: Boolean = false,
    val unlockedTemplateIds: List<String> = emptyList(),
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class DynamicTemplate(
    @DocumentId val id: String = "",
    val name: String = "",
    val subtitle: String = "",
    val culture: String = "ROYAL_INDIAN",
    val tier: String = "free",
    val artworkKey: String = "royal_indian",
    val primaryHex: String = "#5C1124",
    val accentHex: String = "#C6922E",
    val surfaceHex: String = "#FAF6F0",
    val openingStyle: String = "doors",
    val ambientEffect: String = "petals",
    val fontStyle: String = "playfair",
    val createdBy: String = "",
    @ServerTimestamp val createdAt: Timestamp? = null
) {
    fun toWeddingTemplate(): WeddingTemplate {
        val parsedCulture = TemplateCulture.entries.firstOrNull { it.name == culture }
            ?: TemplateCulture.ROYAL_INDIAN
        val artwork = when (artworkKey) {
            "nikah_heritage" -> R.drawable.img_tpl_nikah_heritage
            "ivory_floral" -> R.drawable.img_tpl_ivory_floral
            "destination_sunset" -> R.drawable.img_tpl_destination_sunset
            else -> R.drawable.img_tpl_royal_indian
        }
        return WeddingTemplate(
            id = id.ifBlank { "custom_${name.lowercase().replace(Regex("[^a-z0-9]+"), "_")}" },
            name = name,
            subtitle = subtitle,
            culture = parsedCulture,
            tier = if (tier == "pro") "pro" else "free",
            collectionBadge = "Admin Studio",
            artworkRes = artwork,
            primaryHex = primaryHex,
            accentHex = accentHex,
            surfaceHex = surfaceHex,
            defaultOpeningStyle = openingStyle,
            ambientEffect = ambientEffect,
            fontStyle = fontStyle,
            isAdminDynamic = true,
            defaultBlessing = "Together with their loving families",
            defaultBride = "Ananya",
            defaultGroom = "Rohan",
            defaultVenue = "Royal Heritage Courtyard, Udaipur",
            defaultMapQuery = "Udaipur, Rajasthan",
            defaultWelcome = "With joyful hearts, we invite you to celebrate our union.",
            defaultWardrobe = "Traditional Ethnic & Festive Pastels",
            defaultNearby = "City Palace, Lake Pichola, Vintage Bazaar",
            defaultEvents = OvidSiTemplateCatalog.defaultRoyalEvents
        )
    }
}

@Keep
@IgnoreExtraProperties
data class PublishedSite(
    @DocumentId val id: String = "",
    val userId: String = "",
    val slug: String = "",
    val liveUrl: String = "",
    val invitationId: String = "",
    val templateId: String = "",
    val templateName: String = "",
    val brideName: String = "",
    val groomName: String = "",
    val weddingDateLabel: String = "",
    val primaryVenueName: String = "",
    val watermarkEnabled: Boolean = true,
    @ServerTimestamp val deployedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class CeremonyEvent(
    val title: String = "",
    val dateLabel: String = "",
    val timeLabel: String = "",
    val venue: String = "",
    val dressCode: String = "",
    val mapQuery: String = ""
) {
    fun toMap(): Map<String, Any> = mapOf(
        "title" to title.take(80),
        "dateLabel" to dateLabel.take(40),
        "timeLabel" to timeLabel.take(30),
        "venue" to venue.take(120),
        "dressCode" to dressCode.take(60),
        "mapQuery" to mapQuery.take(200)
    )
}

@Keep
@IgnoreExtraProperties
data class WeddingInvitation(
    @DocumentId val id: String = "",
    val userId: String = "",
    val templateId: String = "ayodhya_mandir_classic",
    val templateTier: String = "free",
    val paid: Boolean = false,
    val slug: String = "ananya-rohan",
    val hostSide: String = "both", // "both" | "bride" | "groom"
    val brideName: String = "Ananya",
    val groomName: String = "Rohan",
    val familyBlessing: String = "Together with their families",
    val weddingDateMillis: Long = System.currentTimeMillis() + 45L * 24L * 60L * 60L * 1000L,
    val weddingDateLabel: String = "18 December 2026",
    val openingStyle: String = "doors",
    val primaryVenueName: String = "City Palace Courtyard, Udaipur",
    val primaryVenueMapQuery: String = "City Palace, Udaipur, Rajasthan",
    val welcomeMessage: String = "With joy in our hearts, we invite you to celebrate the beginning of our forever.",
    val wardrobeGuide: String = "Haldi: Sunshine Yellow • Sangeet: Indo-Western Glam • Wedding: Royal Ethnic",
    val nearbyPlaces: String = "Lake Pichola Sunset Boat • City Palace Museum • Sajjangarh Fort",
    val videoLink: String = "",
    val coverPhotoUri: String? = null,
    val showCountdown: Boolean = true,
    val showScratchDate: Boolean = true,
    val showRsvpSection: Boolean = true,
    val events: List<CeremonyEvent> = emptyList(),
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
) {
    fun displayCouplePair(): Pair<String, String> =
        if (hostSide == "groom") groomName to brideName else brideName to groomName

    fun toCreateMap(ownerUid: String): Map<String, Any> {
        val base = mutableMapOf<String, Any>(
            "userId" to ownerUid,
            "templateId" to templateId.take(64),
            "templateTier" to if (templateTier == "pro") "pro" else "free",
            "paid" to false, // Strictly false on client creation; server updates paid = true
            "slug" to sanitizeSlug(slug),
            "hostSide" to sanitizeHostSide(hostSide),
            "brideName" to brideName.trim().take(60),
            "groomName" to groomName.trim().take(60),
            "familyBlessing" to familyBlessing.trim().take(220),
            "weddingDateMillis" to weddingDateMillis.coerceAtLeast(1L),
            "weddingDateLabel" to weddingDateLabel.trim().take(64),
            "openingStyle" to sanitizeOpeningStyle(openingStyle),
            "primaryVenueName" to primaryVenueName.trim().take(140),
            "primaryVenueMapQuery" to primaryVenueMapQuery.trim().take(250),
            "welcomeMessage" to welcomeMessage.trim().take(500),
            "wardrobeGuide" to wardrobeGuide.trim().take(300),
            "nearbyPlaces" to nearbyPlaces.trim().take(300),
            "videoLink" to videoLink.trim().take(300),
            "showCountdown" to showCountdown,
            "showScratchDate" to showScratchDate,
            "showRsvpSection" to showRsvpSection,
            "events" to events.take(8).map { it.toMap() },
            "createdAt" to FieldValue.serverTimestamp(),
            "updatedAt" to FieldValue.serverTimestamp()
        )
        coverPhotoUri?.takeIf { it.isNotBlank() }?.let {
            base["coverPhotoUri"] = it.take(500)
        }
        return base
    }

    fun toUpdateMap(): Map<String, Any> {
        val base = mutableMapOf<String, Any>(
            "templateId" to templateId.take(64),
            "templateTier" to if (templateTier == "pro") "pro" else "free",
            "slug" to sanitizeSlug(slug),
            "hostSide" to sanitizeHostSide(hostSide),
            "brideName" to brideName.trim().take(60),
            "groomName" to groomName.trim().take(60),
            "familyBlessing" to familyBlessing.trim().take(220),
            "weddingDateMillis" to weddingDateMillis.coerceAtLeast(1L),
            "weddingDateLabel" to weddingDateLabel.trim().take(64),
            "openingStyle" to sanitizeOpeningStyle(openingStyle),
            "primaryVenueName" to primaryVenueName.trim().take(140),
            "primaryVenueMapQuery" to primaryVenueMapQuery.trim().take(250),
            "welcomeMessage" to welcomeMessage.trim().take(500),
            "wardrobeGuide" to wardrobeGuide.trim().take(300),
            "nearbyPlaces" to nearbyPlaces.trim().take(300),
            "videoLink" to videoLink.trim().take(300),
            "showCountdown" to showCountdown,
            "showScratchDate" to showScratchDate,
            "showRsvpSection" to showRsvpSection,
            "events" to events.take(8).map { it.toMap() },
            "updatedAt" to FieldValue.serverTimestamp()
        )
        coverPhotoUri?.takeIf { it.isNotBlank() }?.let {
            base["coverPhotoUri"] = it.take(500)
        }
        return base
    }

    companion object {
        fun sanitizeOpeningStyle(raw: String): String =
            when (raw) {
                "doors", "envelope", "curtain", "arch" -> raw
                else -> "doors"
            }

        fun sanitizeHostSide(raw: String): String =
            when (raw) {
                "bride", "groom", "both" -> raw
                else -> "both"
            }

        fun sanitizeSlug(raw: String): String {
            val cleaned = raw.lowercase()
                .replace(Regex("[^a-z0-9\\-]+"), "-")
                .replace(Regex("-{2,}"), "-")
                .trim('-')
                .take(48)
            return cleaned
        }
    }
}

@Keep
@IgnoreExtraProperties
data class GuestRsvp(
    @DocumentId val id: String = "",
    val userId: String = "",
    val guestName: String = "",
    val attending: Boolean = true,
    val guestCount: Long = 1L,
    val message: String = "",
    @ServerTimestamp val createdAt: Timestamp? = null
)

enum class TemplateCulture(val label: String) {
    ALL("All"),
    SACRED_TEMPLE("Sacred Temple"),
    ROYAL_INDIAN("Royal Palace"),
    NIKAH_WALIMA("Nikah & Walima"),
    CLASSIC_FLORAL("Classic Floral"),
    DESTINATION("Destination")
}

data class WeddingTemplate(
    val id: String,
    val name: String,
    val subtitle: String,
    val culture: TemplateCulture,
    val tier: String, // "free" or "pro"
    val collectionBadge: String, // "Classic", "Signature", "Royale", "Admin Studio"
    @DrawableRes val artworkRes: Int,
    val primaryHex: String,
    val accentHex: String,
    val surfaceHex: String,
    val defaultOpeningStyle: String, // "doors" | "envelope" | "curtain" | "arch"
    val ambientEffect: String, // "petals" | "gold_dust" | "starlight" | "none"
    val fontStyle: String, // "playfair" | "cinzel" | "great_vibes" | "cormorant"
    val isAdminDynamic: Boolean = false,
    val defaultBlessing: String,
    val defaultBride: String,
    val defaultGroom: String,
    val defaultVenue: String,
    val defaultMapQuery: String,
    val defaultWelcome: String,
    val defaultWardrobe: String,
    val defaultNearby: String,
    val defaultEvents: List<CeremonyEvent>
)

object OvidSiTemplateCatalog {

    val defaultRoyalEvents = listOf(
        CeremonyEvent("Haldi Ceremony", "17 Dec 2026", "10:30 AM", "Marigold Veranda", "Sunshine Yellow & Ivory", "Rambagh Palace, Jaipur"),
        CeremonyEvent("Sangeet Evening", "17 Dec 2026", "7:30 PM", "Crystal Ballroom", "Indo-Western Glam", "Rambagh Palace, Jaipur"),
        CeremonyEvent("Wedding & Pheras", "18 Dec 2026", "6:00 PM", "Royal Palace Lawn", "Traditional Festive", "Rambagh Palace, Jaipur")
    )

    val defaultSacredEvents = listOf(
        CeremonyEvent("Ganesh Sthapana & Haldi", "17 Dec 2026", "9:30 AM", "Sandstone Courtyard", "Saffron & Yellow Silk", "Ayodhya Heritage Pavilion"),
        CeremonyEvent("Sangeet & Bhajan Sandhya", "17 Dec 2026", "7:00 PM", "Lotus Mandapam", "Festive Traditional", "Ayodhya Heritage Pavilion"),
        CeremonyEvent("Shubh Vivah & Pheras", "18 Dec 2026", "5:30 PM", "Sacred Sanctum Lawn", "Heritage Banarasi", "Ayodhya Heritage Pavilion")
    )

    val defaultNikahEvents = listOf(
        CeremonyEvent("Dholki & Mehendi", "22 Jan 2027", "6:00 PM", "Jasmine Courtyard", "Emerald & Gold", "Taj Falaknuma Palace, Hyderabad"),
        CeremonyEvent("Nikah Ceremony", "23 Jan 2027", "4:30 PM", "Grand Arch Pavilion", "Ivory & Zardozi", "Taj Falaknuma Palace, Hyderabad"),
        CeremonyEvent("Dawat-e-Walima", "24 Jan 2027", "7:30 PM", "Nizam Banquet Hall", "Formal Evening", "Taj Falaknuma Palace, Hyderabad")
    )

    val defaultSouthIndianEvents = listOf(
        CeremonyEvent("Nalangu & Mehendi", "14 Feb 2027", "10:00 AM", "Jasmine Courtyard", "Turmeric & Parrot Green", "Temple Mandapam, Chennai"),
        CeremonyEvent("Kashi Yatra & Oonjal", "15 Feb 2027", "7:30 AM", "Gopuram Pavilion", "Kanjeevaram Silk", "Temple Mandapam, Chennai"),
        CeremonyEvent("Muhurtham & Sadhya", "15 Feb 2027", "9:15 AM", "Grand Sabha Hall", "Traditional Veshti & Saree", "Temple Mandapam, Chennai")
    )

    val defaultDestinationEvents = listOf(
        CeremonyEvent("Welcome Sundowner", "26 Nov 2027", "4:30 PM", "Lakeside Sunset Pier", "Resort Linen & Pastels", "The Leela Palace, Udaipur"),
        CeremonyEvent("Lakeside Varmala & Pheras", "27 Nov 2027", "5:00 PM", "Terrace Mandap", "Ivory, Champagne & Gold", "The Leela Palace, Udaipur"),
        CeremonyEvent("Starlight After-Party", "27 Nov 2027", "9:30 PM", "Marble Courtyard", "Cocktail Metallic", "The Leela Palace, Udaipur")
    )

    val templates: List<WeddingTemplate> = listOf(
        // === 1. SACRED TEMPLE HERITAGE (6 Templates) ===
        WeddingTemplate(
            id = "ayodhya_mandir_classic",
            name = "Sacred Mandir Classic",
            subtitle = "Saffron sandstone temple arch, diya glow & sacred vows timeline",
            culture = TemplateCulture.SACRED_TEMPLE,
            tier = "free",
            collectionBadge = "Classic",
            artworkRes = R.drawable.img_tpl_royal_indian,
            primaryHex = "#7A2814",
            accentHex = "#D49B35",
            surfaceHex = "#FCF7EE",
            defaultOpeningStyle = "doors",
            ambientEffect = "gold_dust",
            fontStyle = "cinzel",
            defaultBlessing = "|| Shri Ganeshay Namah ||\nWith divine blessings of our elders & family",
            defaultBride = "Ananya",
            defaultGroom = "Rohan",
            defaultVenue = "Surya Heritage Mandapam, Jaipur",
            defaultMapQuery = "Jaipur Heritage Palace, Rajasthan",
            defaultWelcome = "Under sacred temple bells and golden diyas, we invite you to bless our union.",
            defaultWardrobe = "Saffron, Ivory & Traditional Silk Attire",
            defaultNearby = "Hawa Mahal • Amber Fort • Johari Bazaar",
            defaultEvents = defaultSacredEvents
        ),
        WeddingTemplate(
            id = "ayodhya_mandir_signature",
            name = "Sacred Mandir Signature",
            subtitle = "Carved sandstone sanctum arch with floating petals, wardrobe & maps",
            culture = TemplateCulture.SACRED_TEMPLE,
            tier = "pro",
            collectionBadge = "Signature",
            artworkRes = R.drawable.img_tpl_royal_indian,
            primaryHex = "#631C12",
            accentHex = "#CE9630",
            surfaceHex = "#FDF8EF",
            defaultOpeningStyle = "arch",
            ambientEffect = "petals",
            fontStyle = "cinzel",
            defaultBlessing = "|| Mangalam Bhagwan Vishnu ||\nTogether with both families",
            defaultBride = "Vaidehi",
            defaultGroom = "Raghav",
            defaultVenue = "Heritage Sandstone Courtyard, Varanasi",
            defaultMapQuery = "Varanasi Heritage Palace, Uttar Pradesh",
            defaultWelcome = "Join us for a timeless sacred celebration filled with devotion, music, and warmth.",
            defaultWardrobe = "Banarasi Silk, Marigold & Temple Gold",
            defaultNearby = "Dashashwamedh Ghat • Kashi Corridor • Sarnath",
            defaultEvents = defaultSacredEvents
        ),
        WeddingTemplate(
            id = "ayodhya_mandir_royale",
            name = "Sacred Mandir Royale",
            subtitle = "Crimson silk & 24K gold sanctum curtain reveal with live stream hub",
            culture = TemplateCulture.SACRED_TEMPLE,
            tier = "pro",
            collectionBadge = "Royale",
            artworkRes = R.drawable.img_tpl_royal_indian,
            primaryHex = "#4B0C18",
            accentHex = "#DFAC47",
            surfaceHex = "#FBF5E9",
            defaultOpeningStyle = "curtain",
            ambientEffect = "gold_dust",
            fontStyle = "cinzel",
            defaultBlessing = "|| Shri Sita Ram ||\nCordially inviting you to our royal sacred wedding",
            defaultBride = "Janaki",
            defaultGroom = "Aditya",
            defaultVenue = "Rajwada Temple Pavilion, Udaipur",
            defaultMapQuery = "City Palace, Udaipur, Rajasthan",
            defaultWelcome = "Celebrate three grand days of sacred rituals, royal hospitality, and joyful togetherness.",
            defaultWardrobe = "Crimson Velvet, Royal Gold & Heritage Jewelry",
            defaultNearby = "Jagdish Temple • Pichola Lake • Bagore Ki Haveli",
            defaultEvents = defaultSacredEvents
        ),
        WeddingTemplate(
            id = "shiv_parvati_divine",
            name = "Kailash Divine Union",
            subtitle = "Midnight indigo & silver crescent serenity with starlight shimmer",
            culture = TemplateCulture.SACRED_TEMPLE,
            tier = "pro",
            collectionBadge = "Signature",
            artworkRes = R.drawable.img_tpl_destination_sunset,
            primaryHex = "#1E2749",
            accentHex = "#D2A85A",
            surfaceHex = "#F6F5FA",
            defaultOpeningStyle = "arch",
            ambientEffect = "starlight",
            fontStyle = "cinzel",
            defaultBlessing = "|| Om Namah Shivaya ||\nTwo souls united in eternal harmony",
            defaultBride = "Gauri",
            defaultGroom = "Shivaay",
            defaultVenue = "Ananda Himalayan Courtyard, Rishikesh",
            defaultMapQuery = "Rishikesh, Uttarakhand",
            defaultWelcome = "Amidst serene mountain breezes and sacred chants, bless us as we step into forever.",
            defaultWardrobe = "Ivory, Indigo & Antique Silver Accents",
            defaultNearby = "Triveni Ghat • Lakshman Jhula • Himalayan Overlook",
            defaultEvents = defaultSacredEvents
        ),
        WeddingTemplate(
            id = "radha_krishna_vrindavan",
            name = "Vrindavan Peacock Flute",
            subtitle = "Peacock teal & burnished gold lotus garden with floating jasmine",
            culture = TemplateCulture.SACRED_TEMPLE,
            tier = "pro",
            collectionBadge = "Signature",
            artworkRes = R.drawable.img_tpl_nikah_heritage,
            primaryHex = "#0E4A52",
            accentHex = "#D7A43E",
            surfaceHex = "#F5F9F7",
            defaultOpeningStyle = "doors",
            ambientEffect = "petals",
            fontStyle = "playfair",
            defaultBlessing = "|| Radhe Krishna ||\nA timeless celebration of eternal love",
            defaultBride = "Radhika",
            defaultGroom = "Madhav",
            defaultVenue = "Nidhivan Lotus Estate, Mathura",
            defaultMapQuery = "Vrindavan, Uttar Pradesh",
            defaultWelcome = "With melody, marigolds, and devotion, we invite you to celebrate our joyous wedding.",
            defaultWardrobe = "Peacock Teal, Lotus Pink & Golden Silk",
            defaultNearby = "Prem Mandir • Yamuna Aarti • Heritage Gardens",
            defaultEvents = defaultSacredEvents
        ),
        WeddingTemplate(
            id = "ganpati_mangal_utsav",
            name = "Mangal Ganpati Utsav",
            subtitle = "Vermilion & marigold festive welcome with tactile wax seal reveal",
            culture = TemplateCulture.SACRED_TEMPLE,
            tier = "free",
            collectionBadge = "Classic",
            artworkRes = R.drawable.img_tpl_royal_indian,
            primaryHex = "#8C1D18",
            accentHex = "#E09F3E",
            surfaceHex = "#FFF8F0",
            defaultOpeningStyle = "envelope",
            ambientEffect = "petals",
            fontStyle = "playfair",
            defaultBlessing = "|| Vakratunda Mahakaya ||\nSeeking Lord Ganesha's blessings for our new beginning",
            defaultBride = "Aarohi",
            defaultGroom = "Vihaan",
            defaultVenue = "Deccan Heritage Lawn, Pune",
            defaultMapQuery = "Pune, Maharashtra",
            defaultWelcome = "Come share in laughter, festive sweets, and blessings as our families become one.",
            defaultWardrobe = "Paithani Silk, Marigold & Coral Festive",
            defaultNearby = "Shaniwar Wada • Aga Khan Palace • Koregaon Park",
            defaultEvents = defaultRoyalEvents
        ),

        // === 2. ROYAL PALACE & REGIONAL HERITAGE (5 Templates) ===
        WeddingTemplate(
            id = "royal_indian_free",
            name = "Marigold Jharokha",
            subtitle = "Festive Rajasthani palace arch with Haldi, Sangeet & Pheras",
            culture = TemplateCulture.ROYAL_INDIAN,
            tier = "free",
            collectionBadge = "Classic",
            artworkRes = R.drawable.img_tpl_royal_indian,
            primaryHex = "#5C1124",
            accentHex = "#C6922E",
            surfaceHex = "#FAF5EC",
            defaultOpeningStyle = "doors",
            ambientEffect = "petals",
            fontStyle = "playfair",
            defaultBlessing = "|| Shri Ganeshay Namah ||\nWith the blessings of Smt. Meera & Shri Rajesh Sharma",
            defaultBride = "Ananya",
            defaultGroom = "Rohan",
            defaultVenue = "Rambagh Courtyard, Jaipur",
            defaultMapQuery = "Rambagh Palace, Jaipur, Rajasthan",
            defaultWelcome = "With joyful hearts, we invite you and your family to bless us as we begin our sacred journey.",
            defaultWardrobe = "Haldi: Yellow • Sangeet: Glam • Pheras: Traditional",
            defaultNearby = "City Palace • Hawa Mahal • Nahargarh Sunset",
            defaultEvents = defaultRoyalEvents
        ),
        WeddingTemplate(
            id = "royal_indian_pro",
            name = "Maharaja Velvet Darbar",
            subtitle = "Heirloom imperial burgundy velvet doors with gilded 4-day itinerary",
            culture = TemplateCulture.ROYAL_INDIAN,
            tier = "pro",
            collectionBadge = "Royale",
            artworkRes = R.drawable.img_tpl_royal_indian,
            primaryHex = "#430A19",
            accentHex = "#D8A94B",
            surfaceHex = "#FDF8F0",
            defaultOpeningStyle = "doors",
            ambientEffect = "gold_dust",
            fontStyle = "cinzel",
            defaultBlessing = "With the infinite blessings of elders & loved ones",
            defaultBride = "Meera",
            defaultGroom = "Kabir",
            defaultVenue = "Taj Lake Palace, Udaipur",
            defaultMapQuery = "Taj Lake Palace, Udaipur, Rajasthan",
            defaultWelcome = "Two royal lineages unite beneath the Udaipur stars. Your gracious presence completes our celebration.",
            defaultWardrobe = "Jewel Tones, Velvet Sherwanis & Heirloom Lehengas",
            defaultNearby = "Lake Pichola • City Palace • Monsoon Palace",
            defaultEvents = defaultRoyalEvents + CeremonyEvent("Grand Reception", "19 Dec 2026", "8:00 PM", "Zenana Mahal", "Black Tie Heritage", "Taj Lake Palace, Udaipur")
        ),
        WeddingTemplate(
            id = "south_indian_signature",
            name = "Kanjeevaram Temple Silk",
            subtitle = "Banana leaf emerald, turmeric gold & Muhurtham ritual itinerary",
            culture = TemplateCulture.ROYAL_INDIAN,
            tier = "pro",
            collectionBadge = "Signature",
            artworkRes = R.drawable.img_tpl_nikah_heritage,
            primaryHex = "#1B4D3E",
            accentHex = "#D4A024",
            surfaceHex = "#FCF9EE",
            defaultOpeningStyle = "arch",
            ambientEffect = "petals",
            fontStyle = "playfair",
            defaultBlessing = "Subhamastu • With the blessings of our parents & grandparents",
            defaultBride = "Nivedita",
            defaultGroom = "Karthik",
            defaultVenue = "Chettinad Heritage Mandapam, Chennai",
            defaultMapQuery = "Chennai, Tamil Nadu",
            defaultWelcome = "Join us for traditional Nadaswaram melodies, Kashi Yatra, Muhurtham, and a grand banana-leaf feast.",
            defaultWardrobe = "Kanjeevaram Silk Sarees & Traditional Veshti",
            defaultNearby = "Kapaleeshwarar Temple • Marina Breeze • Mahabalipuram",
            defaultEvents = defaultSouthIndianEvents
        ),
        WeddingTemplate(
            id = "anand_karaj_golden",
            name = "Golden Sarovar Heritage",
            subtitle = "Luminous alabaster & saffron dome arch for Anand Karaj celebrations",
            culture = TemplateCulture.ROYAL_INDIAN,
            tier = "pro",
            collectionBadge = "Signature",
            artworkRes = R.drawable.img_tpl_destination_sunset,
            primaryHex = "#8A4B08",
            accentHex = "#D9A438",
            surfaceHex = "#FFFDF7",
            defaultOpeningStyle = "doors",
            ambientEffect = "gold_dust",
            fontStyle = "cinzel",
            defaultBlessing = "Ik Onkar • With the blessings of Waheguru Ji & our families",
            defaultBride = "Meher",
            defaultGroom = "Angad",
            defaultVenue = "Sarovar Heritage Estate, Amritsar",
            defaultMapQuery = "Amritsar, Punjab",
            defaultWelcome = "With gratitude and joy, we invite you to bless us during our morning Anand Karaj and evening celebrations.",
            defaultWardrobe = "Pastel Ivory, Peach & Royal Saffron",
            defaultNearby = "Sri Harmandir Sahib • Heritage Street • Gobindgarh Fort",
            defaultEvents = defaultRoyalEvents
        ),
        WeddingTemplate(
            id = "jaipur_haveli_royale",
            name = "Pink City Haveli Royale",
            subtitle = "Terracotta rose palace courtyard with falling rose petals & concierge",
            culture = TemplateCulture.ROYAL_INDIAN,
            tier = "pro",
            collectionBadge = "Royale",
            artworkRes = R.drawable.img_tpl_destination_sunset,
            primaryHex = "#8E3342",
            accentHex = "#D19E4B",
            surfaceHex = "#FDF6F2",
            defaultOpeningStyle = "curtain",
            ambientEffect = "petals",
            fontStyle = "cormorant",
            defaultBlessing = "Padharo Mhare Des • Together with our loving families",
            defaultBride = "Tara",
            defaultGroom = "Samar",
            defaultVenue = "Samode Haveli Courtyard, Jaipur",
            defaultMapQuery = "Samode Haveli, Jaipur, Rajasthan",
            defaultWelcome = "An intimate royal weekend of folk melodies, candlelit courtyards, and timeless celebration.",
            defaultWardrobe = "Dusty Rose, Champagne & Bandhani Couture",
            defaultNearby = "Amer Fort • Patrika Gate • Bapu Bazaar",
            defaultEvents = defaultRoyalEvents
        ),

        // === 3. NIKAH & WALIMA ROYAL COLLECTION (3 Templates) ===
        WeddingTemplate(
            id = "nikah_heritage_free",
            name = "Emerald Noor Nikah",
            subtitle = "Mughal arch lantern motif crafted for Nikah & Dawat-e-Walima",
            culture = TemplateCulture.NIKAH_WALIMA,
            tier = "free",
            collectionBadge = "Classic",
            artworkRes = R.drawable.img_tpl_nikah_heritage,
            primaryHex = "#124935",
            accentHex = "#C99A3B",
            surfaceHex = "#F7F5EE",
            defaultOpeningStyle = "doors",
            ambientEffect = "gold_dust",
            fontStyle = "playfair",
            defaultBlessing = "Bismillah-ir-Rahman-ir-Rahim\nMr. & Mrs. Tariq Siddiqui cordially invite you",
            defaultBride = "Zoya",
            defaultGroom = "Ayaan",
            defaultVenue = "Falaknuma Heritage Gardens, Hyderabad",
            defaultMapQuery = "Taj Falaknuma Palace, Hyderabad",
            defaultWelcome = "With gratitude to the Almighty, we joyfully request your presence and duas at our Nikah.",
            defaultWardrobe = "Emerald, Ivory & Classic Zardozi",
            defaultNearby = "Charminar • Chowmahalla Palace • Hussain Sagar",
            defaultEvents = defaultNikahEvents
        ),
        WeddingTemplate(
            id = "nikah_heritage_pro",
            name = "Shahi Zardozi Walima",
            subtitle = "Velvet emerald gilded courtyard with curtain reveal & RSVP wall",
            culture = TemplateCulture.NIKAH_WALIMA,
            tier = "pro",
            collectionBadge = "Royale",
            artworkRes = R.drawable.img_tpl_nikah_heritage,
            primaryHex = "#0B3726",
            accentHex = "#DCAC4A",
            surfaceHex = "#FAF8F2",
            defaultOpeningStyle = "curtain",
            ambientEffect = "starlight",
            fontStyle = "cinzel",
            defaultBlessing = "In the name of Allah, the Most Gracious & Most Merciful",
            defaultBride = "Amina",
            defaultGroom = "Zain",
            defaultVenue = "Noor Mahal Palace, Lucknow",
            defaultMapQuery = "Lucknow Heritage Palace, Uttar Pradesh",
            defaultWelcome = "Join our families for an unforgettable weekend of blessings, ghazals, and royal hospitality.",
            defaultWardrobe = "Velvet Emerald, Ivory & Champagne Gold",
            defaultNearby = "Bara Imambara • Rumi Darwaza • Hazratganj",
            defaultEvents = defaultNikahEvents
        ),
        WeddingTemplate(
            id = "nizam_ivory_nikah",
            name = "Nizam Pearl & Crescent",
            subtitle = "Pearl ivory, moonlight filigree & calligraphic couple monogram",
            culture = TemplateCulture.NIKAH_WALIMA,
            tier = "pro",
            collectionBadge = "Signature",
            artworkRes = R.drawable.img_tpl_ivory_floral,
            primaryHex = "#243B35",
            accentHex = "#C29B52",
            surfaceHex = "#FBF9F4",
            defaultOpeningStyle = "envelope",
            ambientEffect = "starlight",
            fontStyle = "great_vibes",
            defaultBlessing = "And We created you in pairs • With the blessings of our elders",
            defaultBride = "Inaya",
            defaultGroom = "Rehan",
            defaultVenue = "Golconda Pearl Pavilion, Hyderabad",
            defaultMapQuery = "Hyderabad, Telangana",
            defaultWelcome = "Please honor us with your presence and warm prayers as we begin our blessed life together.",
            defaultWardrobe = "Pearl Ivory, Sage & Soft Gold",
            defaultNearby = "Golconda Fort • Jubilee Hills • Laad Bazaar",
            defaultEvents = defaultNikahEvents
        ),

        // === 4. CLASSIC FLORAL & EDITORIAL MINIMAL (2 Templates) ===
        WeddingTemplate(
            id = "ivory_floral_free",
            name = "Blush Peony Wax Seal",
            subtitle = "Watercolor cotton paper with tactile wax seal envelope & calligraphy",
            culture = TemplateCulture.CLASSIC_FLORAL,
            tier = "free",
            collectionBadge = "Classic",
            artworkRes = R.drawable.img_tpl_ivory_floral,
            primaryHex = "#6E3546",
            accentHex = "#B78B4B",
            surfaceHex = "#FBF8F3",
            defaultOpeningStyle = "envelope",
            ambientEffect = "petals",
            fontStyle = "great_vibes",
            defaultBlessing = "Together with their loving families",
            defaultBride = "Clara",
            defaultGroom = "Arjun",
            defaultVenue = "The Conservatory Estate, Bengaluru",
            defaultMapQuery = "Bengaluru Botanical Estate, Karnataka",
            defaultWelcome = "We warmly invite you to witness our vows and raise a toast to love, laughter, and forever.",
            defaultWardrobe = "Garden Pastels, Linen & Cocktail Formal",
            defaultNearby = "Lalbagh Gardens • Cubbon Park • Indiranagar",
            defaultEvents = defaultRoyalEvents
        ),
        WeddingTemplate(
            id = "ivory_floral_pro",
            name = "Atelier Botanical Couture",
            subtitle = "Editorial couture stationery with Cormorant serif & gold foil scratch",
            culture = TemplateCulture.CLASSIC_FLORAL,
            tier = "pro",
            collectionBadge = "Signature",
            artworkRes = R.drawable.img_tpl_ivory_floral,
            primaryHex = "#5A2A3B",
            accentHex = "#C49A52",
            surfaceHex = "#FDFBF7",
            defaultOpeningStyle = "envelope",
            ambientEffect = "gold_dust",
            fontStyle = "cormorant",
            defaultBlessing = "Request the honor of your gracious presence",
            defaultBride = "Rhea",
            defaultGroom = "Siddharth",
            defaultVenue = "Sula Vineyard Amphitheatre, Nashik",
            defaultMapQuery = "Sula Vineyards, Nashik, Maharashtra",
            defaultWelcome = "Come celebrate love among the vines with heartfelt vows, fine dining, and twilight music.",
            defaultWardrobe = "Champagne Silk, Sage & Black Tie Optional",
            defaultNearby = "Gangapur Dam • York Winery • Trimbak Hills",
            defaultEvents = defaultDestinationEvents
        ),

        // === 5. DESTINATION RESORT & VENUE COLLECTION (2 Templates) ===
        WeddingTemplate(
            id = "destination_sunset_pro",
            name = "Udaipur Lakeside Resort",
            subtitle = "Golden-hour resort mandap with travel guide, wardrobe & live stream",
            culture = TemplateCulture.DESTINATION,
            tier = "pro",
            collectionBadge = "Signature",
            artworkRes = R.drawable.img_tpl_destination_sunset,
            primaryHex = "#7A3B28",
            accentHex = "#C8953E",
            surfaceHex = "#FBF5EE",
            defaultOpeningStyle = "curtain",
            ambientEffect = "gold_dust",
            fontStyle = "cormorant",
            defaultBlessing = "Two souls, one unforgettable destination celebration",
            defaultBride = "Diya",
            defaultGroom = "Dev",
            defaultVenue = "Leela Lakeside Pavilion, Udaipur",
            defaultMapQuery = "The Leela Palace, Udaipur, Rajasthan",
            defaultWelcome = "Pack your festive finest and join us by the lake for three sun-drenched days of warmth and joy.",
            defaultWardrobe = "Sundowner: Resort Chic • Pheras: Ivory & Gold • Gala: Metallic",
            defaultNearby = "Lake Pichola Cruise • Fateh Sagar • Monsoon Palace",
            defaultEvents = defaultDestinationEvents
        ),
        WeddingTemplate(
            id = "destination_venue_free",
            name = "Himalayan Mist Estate",
            subtitle = "Minimalist mountain venue showcase with itinerary & explore guide",
            culture = TemplateCulture.DESTINATION,
            tier = "free",
            collectionBadge = "Classic",
            artworkRes = R.drawable.img_tpl_destination_sunset,
            primaryHex = "#3D4B3E",
            accentHex = "#B98D46",
            surfaceHex = "#F8F7F2",
            defaultOpeningStyle = "arch",
            ambientEffect = "petals",
            fontStyle = "playfair",
            defaultBlessing = "A weekend in the hills celebrating love & family",
            defaultBride = "Kavya",
            defaultGroom = "Neel",
            defaultVenue = "Pinecrest Heritage Resort, Jim Corbett",
            defaultMapQuery = "Jim Corbett National Park, Uttarakhand",
            defaultWelcome = "Escape to the misty pines with us for bonfire music, sunlit vows, and unforgettable memories.",
            defaultWardrobe = "Earthy Neutrals, Cozy Shawls & Festive Pastels",
            defaultNearby = "Kosi Riverfront • Garjiya Temple • Forest Safari",
            defaultEvents = defaultDestinationEvents
        )
    )

    fun byId(templateId: String, extraTemplates: List<WeddingTemplate> = emptyList()): WeddingTemplate =
        (extraTemplates + templates).firstOrNull { it.id == templateId } ?: templates.first()

    fun createDraftFromTemplate(userId: String, template: WeddingTemplate): WeddingInvitation =
        WeddingInvitation(
            id = "",
            userId = userId,
            templateId = template.id,
            templateTier = template.tier,
            paid = false,
            slug = WeddingInvitation.sanitizeSlug("${template.defaultBride}-${template.defaultGroom}"),
            hostSide = "both",
            brideName = template.defaultBride,
            groomName = template.defaultGroom,
            familyBlessing = template.defaultBlessing,
            weddingDateMillis = System.currentTimeMillis() + 45L * 24L * 60L * 60L * 1000L,
            weddingDateLabel = "18 December 2026",
            openingStyle = template.defaultOpeningStyle,
            primaryVenueName = template.defaultVenue,
            primaryVenueMapQuery = template.defaultMapQuery,
            welcomeMessage = template.defaultWelcome,
            wardrobeGuide = template.defaultWardrobe,
            nearbyPlaces = template.defaultNearby,
            videoLink = "",
            coverPhotoUri = null,
            showCountdown = true,
            showScratchDate = true,
            showRsvpSection = true,
            events = template.defaultEvents
        )
}

data class AdminTemplatePreset(
    val docId: String,
    val name: String,
    val subtitle: String,
    val culture: TemplateCulture,
    val tier: String,
    val artworkKey: String,
    val primaryHex: String,
    val accentHex: String,
    val surfaceHex: String,
    val openingStyle: String,
    val ambientEffect: String,
    val fontStyle: String
)

object OvidSiAdminPresetPack {
    val presets: List<AdminTemplatePreset> = listOf(
        AdminTemplatePreset(
            docId = "cloud_rajwadi_darbar_gold",
            name = "Rajwadi Darbar Gold",
            subtitle = "Royal Rajasthani jharokha with gilded palace doors & 4-day itinerary",
            culture = TemplateCulture.ROYAL_INDIAN,
            tier = "pro",
            artworkKey = "royal_indian",
            primaryHex = "#611022",
            accentHex = "#D6A037",
            surfaceHex = "#FDF7EC",
            openingStyle = "doors",
            ambientEffect = "gold_dust",
            fontStyle = "cinzel"
        ),
        AdminTemplatePreset(
            docId = "cloud_genda_phool_haldi",
            name = "Genda Phool Haldi Utsav",
            subtitle = "Sunlit marigold garlands & festive saffron tones for Haldi & Mehendi",
            culture = TemplateCulture.ROYAL_INDIAN,
            tier = "free",
            artworkKey = "royal_indian",
            primaryHex = "#B85D0B",
            accentHex = "#E5A924",
            surfaceHex = "#FFFBF0",
            openingStyle = "envelope",
            ambientEffect = "petals",
            fontStyle = "playfair"
        ),
        AdminTemplatePreset(
            docId = "cloud_starlight_sangeet",
            name = "Starry Night Sangeet Gala",
            subtitle = "Midnight cocktail glamour with shimmering starlight & dance schedule",
            culture = TemplateCulture.DESTINATION,
            tier = "pro",
            artworkKey = "destination_sunset",
            primaryHex = "#191D3A",
            accentHex = "#D9B25F",
            surfaceHex = "#F5F6FA",
            openingStyle = "curtain",
            ambientEffect = "starlight",
            fontStyle = "cormorant"
        ),
        AdminTemplatePreset(
            docId = "cloud_sacred_kalash_mandala",
            name = "Sacred Kalash Mandala",
            subtitle = "Auspicious sacred mandala, Vedic blessings & traditional pheras timeline",
            culture = TemplateCulture.SACRED_TEMPLE,
            tier = "free",
            artworkKey = "royal_indian",
            primaryHex = "#7E1E16",
            accentHex = "#D49B35",
            surfaceHex = "#FCF7EE",
            openingStyle = "arch",
            ambientEffect = "gold_dust",
            fontStyle = "cinzel"
        ),
        AdminTemplatePreset(
            docId = "cloud_paithani_marathi_lagna",
            name = "Paithani Silk Heritage",
            subtitle = "Maharashtrian silk weave palette with Mangalashtak & family blessings",
            culture = TemplateCulture.ROYAL_INDIAN,
            tier = "pro",
            artworkKey = "nikah_heritage",
            primaryHex = "#5E1742",
            accentHex = "#D4A12A",
            surfaceHex = "#FCF6F9",
            openingStyle = "doors",
            ambientEffect = "petals",
            fontStyle = "playfair"
        ),
        AdminTemplatePreset(
            docId = "cloud_alpona_crimson_heritage",
            name = "Alpona Crimson Heritage",
            subtitle = "Iconic crimson & ivory heritage motifs crafted for sacred celebrations",
            culture = TemplateCulture.SACRED_TEMPLE,
            tier = "pro",
            artworkKey = "royal_indian",
            primaryHex = "#8A131C",
            accentHex = "#D69F3A",
            surfaceHex = "#FFF9F5",
            openingStyle = "arch",
            ambientEffect = "petals",
            fontStyle = "playfair"
        ),
        AdminTemplatePreset(
            docId = "cloud_bandhani_royal_utsav",
            name = "Bandhani Royal Utsav",
            subtitle = "Vibrant Bandhani elegance for Garba nights, Sangeet & Hast Melap",
            culture = TemplateCulture.ROYAL_INDIAN,
            tier = "free",
            artworkKey = "destination_sunset",
            primaryHex = "#9A2A2A",
            accentHex = "#E0A332",
            surfaceHex = "#FFF9F2",
            openingStyle = "doors",
            ambientEffect = "petals",
            fontStyle = "cinzel"
        ),
        AdminTemplatePreset(
            docId = "cloud_swarna_mandapam_classic",
            name = "Swarna Mandapam Classic",
            subtitle = "Auspicious temple gold & mango-leaf toran for Muhurtham celebrations",
            culture = TemplateCulture.SACRED_TEMPLE,
            tier = "pro",
            artworkKey = "royal_indian",
            primaryHex = "#73340E",
            accentHex = "#D9A12B",
            surfaceHex = "#FFFDF5",
            openingStyle = "arch",
            ambientEffect = "gold_dust",
            fontStyle = "cinzel"
        ),
        AdminTemplatePreset(
            docId = "cloud_royal_patiala_suite",
            name = "Royal Patiala Celebration",
            subtitle = "Grand Punjabi wedding suite for Roka, Jaggo, Anand Karaj & Reception",
            culture = TemplateCulture.ROYAL_INDIAN,
            tier = "pro",
            artworkKey = "destination_sunset",
            primaryHex = "#4C1628",
            accentHex = "#D9A441",
            surfaceHex = "#FBF6EF",
            openingStyle = "curtain",
            ambientEffect = "gold_dust",
            fontStyle = "cinzel"
        ),
        AdminTemplatePreset(
            docId = "cloud_goa_palms_sunset",
            name = "Goa Palms Sunset Vows",
            subtitle = "Coastal sunset horizon & breezy resort itinerary for beach weddings",
            culture = TemplateCulture.DESTINATION,
            tier = "free",
            artworkKey = "destination_sunset",
            primaryHex = "#225560",
            accentHex = "#D89C4A",
            surfaceHex = "#FAF7F2",
            openingStyle = "envelope",
            ambientEffect = "petals",
            fontStyle = "cormorant"
        ),
        AdminTemplatePreset(
            docId = "cloud_chinar_valley_heritage",
            name = "Chinar Valley Heritage",
            subtitle = "Warm autumn crimson leaves & artisanal borders for mountain vows",
            culture = TemplateCulture.DESTINATION,
            tier = "pro",
            artworkKey = "destination_sunset",
            primaryHex = "#6D2B23",
            accentHex = "#C89843",
            surfaceHex = "#FBF6F0",
            openingStyle = "curtain",
            ambientEffect = "petals",
            fontStyle = "cormorant"
        ),
        AdminTemplatePreset(
            docId = "cloud_pastel_botanical_soiree",
            name = "Pastel Botanical Soiree",
            subtitle = "Soft sage & blush watercolor florals ideal for daytime garden weddings",
            culture = TemplateCulture.CLASSIC_FLORAL,
            tier = "free",
            artworkKey = "ivory_floral",
            primaryHex = "#4D6656",
            accentHex = "#C29B56",
            surfaceHex = "#F9FBF8",
            openingStyle = "envelope",
            ambientEffect = "petals",
            fontStyle = "great_vibes"
        ),
        AdminTemplatePreset(
            docId = "cloud_editorial_ivory_monogram",
            name = "Editorial Ivory Monogram",
            subtitle = "Ultra-clean luxury typography & sculpted couple crest with minimal calm",
            culture = TemplateCulture.CLASSIC_FLORAL,
            tier = "pro",
            artworkKey = "ivory_floral",
            primaryHex = "#2E2628",
            accentHex = "#B69150",
            surfaceHex = "#FCFBF9",
            openingStyle = "envelope",
            ambientEffect = "none",
            fontStyle = "cormorant"
        ),
        AdminTemplatePreset(
            docId = "cloud_white_rose_chapel",
            name = "White Rose Chapel Vows",
            subtitle = "Timeless pearl white rose florals crafted for Church Vows & Reception",
            culture = TemplateCulture.CLASSIC_FLORAL,
            tier = "free",
            artworkKey = "ivory_floral",
            primaryHex = "#3C4F5C",
            accentHex = "#C09B5A",
            surfaceHex = "#FAFAFC",
            openingStyle = "doors",
            ambientEffect = "petals",
            fontStyle = "great_vibes"
        ),
        AdminTemplatePreset(
            docId = "cloud_mughal_mehendi_jharokha",
            name = "Mughal Mehendi Jharokha",
            subtitle = "Lantern-lit emerald courtyard arch with Dholki, Nikah & Walima guide",
            culture = TemplateCulture.NIKAH_WALIMA,
            tier = "pro",
            artworkKey = "nikah_heritage",
            primaryHex = "#164234",
            accentHex = "#D4A443",
            surfaceHex = "#F7FAF7",
            openingStyle = "arch",
            ambientEffect = "gold_dust",
            fontStyle = "cinzel"
        ),
        AdminTemplatePreset(
            docId = "cloud_velvet_champagne_reception",
            name = "Velvet Champagne Reception",
            subtitle = "Black-tie champagne & burgundy evening suite for grand receptions",
            culture = TemplateCulture.DESTINATION,
            tier = "pro",
            artworkKey = "ivory_floral",
            primaryHex = "#3B1829",
            accentHex = "#D4AA5A",
            surfaceHex = "#FCF9F4",
            openingStyle = "curtain",
            ambientEffect = "starlight",
            fontStyle = "playfair"
        )
    )
}

