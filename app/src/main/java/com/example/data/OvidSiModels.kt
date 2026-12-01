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
    val templateId: String = "royal_indian_free",
    val templateTier: String = "free",
    val paid: Boolean = false,
    val brideName: String = "Ananya",
    val groomName: String = "Rohan",
    val familyBlessing: String = "Together with their families",
    val weddingDateMillis: Long = System.currentTimeMillis() + 30L * 24L * 60L * 60L * 1000L,
    val weddingDateLabel: String = "18 December 2026",
    val openingStyle: String = "doors",
    val primaryVenueName: String = "City Palace Courtyard, Udaipur",
    val primaryVenueMapQuery: String = "City Palace, Udaipur, Rajasthan",
    val welcomeMessage: String = "With joy in our hearts, we invite you to celebrate the beginning of our forever.",
    val coverPhotoUri: String? = null,
    val showCountdown: Boolean = true,
    val showScratchDate: Boolean = true,
    val showRsvpSection: Boolean = true,
    val events: List<CeremonyEvent> = emptyList(),
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
) {
    fun toCreateMap(ownerUid: String): Map<String, Any> {
        val base = mutableMapOf<String, Any>(
            "userId" to ownerUid,
            "templateId" to templateId.take(64),
            "templateTier" to if (templateTier == "pro") "pro" else "free",
            "paid" to false, // Strictly false on client creation; server updates paid = true
            "brideName" to brideName.trim().take(60),
            "groomName" to groomName.trim().take(60),
            "familyBlessing" to familyBlessing.trim().take(220),
            "weddingDateMillis" to weddingDateMillis.coerceAtLeast(1L),
            "weddingDateLabel" to weddingDateLabel.trim().take(64),
            "openingStyle" to sanitizeOpeningStyle(openingStyle),
            "primaryVenueName" to primaryVenueName.trim().take(140),
            "primaryVenueMapQuery" to primaryVenueMapQuery.trim().take(250),
            "welcomeMessage" to welcomeMessage.trim().take(500),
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
            "brideName" to brideName.trim().take(60),
            "groomName" to groomName.trim().take(60),
            "familyBlessing" to familyBlessing.trim().take(220),
            "weddingDateMillis" to weddingDateMillis.coerceAtLeast(1L),
            "weddingDateLabel" to weddingDateLabel.trim().take(64),
            "openingStyle" to sanitizeOpeningStyle(openingStyle),
            "primaryVenueName" to primaryVenueName.trim().take(140),
            "primaryVenueMapQuery" to primaryVenueMapQuery.trim().take(250),
            "welcomeMessage" to welcomeMessage.trim().take(500),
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
                "doors", "envelope", "curtain" -> raw
                else -> "doors"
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
    ALL("All Styles"),
    ROYAL_INDIAN("Royal Indian"),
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
    @DrawableRes val artworkRes: Int,
    val primaryHex: String,
    val accentHex: String,
    val surfaceHex: String,
    val defaultOpeningStyle: String,
    val defaultBlessing: String,
    val defaultBride: String,
    val defaultGroom: String,
    val defaultVenue: String,
    val defaultMapQuery: String,
    val defaultWelcome: String,
    val defaultEvents: List<CeremonyEvent>
)

object OvidSiTemplateCatalog {
    val templates: List<WeddingTemplate> = listOf(
        WeddingTemplate(
            id = "royal_indian_free",
            name = "Marigold Jharokha",
            subtitle = "Festive Rajasthani arch with Haldi, Sangeet & Pheras",
            culture = TemplateCulture.ROYAL_INDIAN,
            tier = "free",
            artworkRes = R.drawable.img_tpl_royal_indian,
            primaryHex = "#5C1124",
            accentHex = "#C6922E",
            surfaceHex = "#FAF5EC",
            defaultOpeningStyle = "doors",
            defaultBlessing = "|| Shri Ganeshay Namah ||\nWith the blessings of Smt. Meera & Shri Rajesh Sharma",
            defaultBride = "Ananya",
            defaultGroom = "Rohan",
            defaultVenue = "Rambagh Courtyard, Jaipur",
            defaultMapQuery = "Rambagh Palace, Jaipur, Rajasthan",
            defaultWelcome = "With joyful hearts, we invite you and your family to bless us as we begin our sacred journey together.",
            defaultEvents = listOf(
                CeremonyEvent("Haldi Ceremony", "17 Dec 2026", "10:30 AM", "Marigold Veranda", "Sunshine Yellow & Ivory", "Rambagh Palace, Jaipur"),
                CeremonyEvent("Sangeet Evening", "17 Dec 2026", "7:30 PM", "Crystal Ballroom", "Indo-Western Glam", "Rambagh Palace, Jaipur"),
                CeremonyEvent("Wedding & Pheras", "18 Dec 2026", "6:00 PM", "Royal Palace Lawn", "Traditional Festive", "Rambagh Palace, Jaipur")
            )
        ),
        WeddingTemplate(
            id = "royal_indian_pro",
            name = "Maharaja Velvet Darbar",
            subtitle = "Bespoke heirloom royal doors with gold foil timeline",
            culture = TemplateCulture.ROYAL_INDIAN,
            tier = "pro",
            artworkRes = R.drawable.img_tpl_royal_indian,
            primaryHex = "#4A0E1E",
            accentHex = "#D4A446",
            surfaceHex = "#FDF8F0",
            defaultOpeningStyle = "doors",
            defaultBlessing = "With the infinite blessings of elders & loved ones",
            defaultBride = "Meera",
            defaultGroom = "Kabir",
            defaultVenue = "Taj Lake Palace, Udaipur",
            defaultMapQuery = "Taj Lake Palace, Udaipur, Rajasthan",
            defaultWelcome = "Two royal lineages unite beneath the Udaipur stars. Your gracious presence will make our celebration complete.",
            defaultEvents = listOf(
                CeremonyEvent("Mehendi Bazaar", "11 Feb 2027", "1:00 PM", "Lotus Pavilion", "Pastel Florals", "Taj Lake Palace, Udaipur"),
                CeremonyEvent("Royal Sangeet", "11 Feb 2027", "8:00 PM", "Darbar Hall", "Jewel Tones", "Taj Lake Palace, Udaipur"),
                CeremonyEvent("Baraat & Varmala", "12 Feb 2027", "5:30 PM", "Lakeside Promenade", "Royal Ethnic", "Taj Lake Palace, Udaipur"),
                CeremonyEvent("Grand Reception", "13 Feb 2027", "7:30 PM", "Zenana Mahal", "Formal Heritage", "Taj Lake Palace, Udaipur")
            )
        ),
        WeddingTemplate(
            id = "nikah_heritage_free",
            name = "Emerald Noor Nikah",
            subtitle = "Mughal arch lantern motif for Nikah & Walima",
            culture = TemplateCulture.NIKAH_WALIMA,
            tier = "free",
            artworkRes = R.drawable.img_tpl_nikah_heritage,
            primaryHex = "#124935",
            accentHex = "#C99A3B",
            surfaceHex = "#F7F5EE",
            defaultOpeningStyle = "doors",
            defaultBlessing = "Bismillah-ir-Rahman-ir-Rahim\nMr. & Mrs. Tariq Siddiqui cordially invite you",
            defaultBride = "Zoya",
            defaultGroom = "Ayaan",
            defaultVenue = "Falaknuma Heritage Gardens, Hyderabad",
            defaultMapQuery = "Taj Falaknuma Palace, Hyderabad",
            defaultWelcome = "With gratitude to the Almighty, we joyfully request the honor of your presence and duas at our Nikah.",
            defaultEvents = listOf(
                CeremonyEvent("Dholki & Mehendi", "22 Jan 2027", "6:00 PM", "Jasmine Courtyard", "Emerald & Gold", "Taj Falaknuma Palace, Hyderabad"),
                CeremonyEvent("Nikah Ceremony", "23 Jan 2027", "4:30 PM", "Grand Arch Pavilion", "Traditional Pastel", "Taj Falaknuma Palace, Hyderabad"),
                CeremonyEvent("Dawat-e-Walima", "24 Jan 2027", "7:30 PM", "Nizam Banquet Hall", "Formal Evening", "Taj Falaknuma Palace, Hyderabad")
            )
        ),
        WeddingTemplate(
            id = "nikah_heritage_pro",
            name = "Shahi Zardozi Walima",
            subtitle = "Velvet emerald gilded courtyard with full guest concierge",
            culture = TemplateCulture.NIKAH_WALIMA,
            tier = "pro",
            artworkRes = R.drawable.img_tpl_nikah_heritage,
            primaryHex = "#0D3B2A",
            accentHex = "#D8AE52",
            surfaceHex = "#FAF8F2",
            defaultOpeningStyle = "curtain",
            defaultBlessing = "In the name of Allah, the Most Gracious & Most Merciful",
            defaultBride = "Amina",
            defaultGroom = "Zain",
            defaultVenue = "Noor Mahal Palace, Lucknow",
            defaultMapQuery = "Lucknow Heritage Palace, Uttar Pradesh",
            defaultWelcome = "Join our families for an unforgettable weekend of blessings, poetry, and celebration as our hearts unite.",
            defaultEvents = listOf(
                CeremonyEvent("Rasm-e-Heena", "05 Mar 2027", "5:30 PM", "Lantern Terrace", "Sage & Gold", "Lucknow, Uttar Pradesh"),
                CeremonyEvent("Nikah & Rukhsati", "06 Mar 2027", "5:00 PM", "Sheesh Mahal", "Ivory & Zardozi", "Lucknow, Uttar Pradesh"),
                CeremonyEvent("Walima Banquet", "07 Mar 2027", "8:00 PM", "Royal Ballroom", "Formal Black & Gold", "Lucknow, Uttar Pradesh")
            )
        ),
        WeddingTemplate(
            id = "ivory_floral_free",
            name = "Blush Peony Wax Seal",
            subtitle = "Timeless watercolor cotton paper with wax envelope reveal",
            culture = TemplateCulture.CLASSIC_FLORAL,
            tier = "free",
            artworkRes = R.drawable.img_tpl_ivory_floral,
            primaryHex = "#6E3546",
            accentHex = "#B78B4B",
            surfaceHex = "#FBF8F3",
            defaultOpeningStyle = "envelope",
            defaultBlessing = "Together with their loving families",
            defaultBride = "Clara",
            defaultGroom = "Arjun",
            defaultVenue = "The Conservatory Estate, Bengaluru",
            defaultMapQuery = "Bengaluru Botanical Estate, Karnataka",
            defaultWelcome = "We warmly invite you to witness our vows and raise a toast to love, laughter, and our new chapter.",
            defaultEvents = listOf(
                CeremonyEvent("Welcome Garden Brunch", "09 Jan 2027", "11:30 AM", "Olive Terrace", "Soft Pastels", "Bengaluru, Karnataka"),
                CeremonyEvent("Wedding Vows", "10 Jan 2027", "4:30 PM", "Rose Glasshouse", "Cocktail Formal", "Bengaluru, Karnataka"),
                CeremonyEvent("Candlelight Dinner", "10 Jan 2027", "7:30 PM", "Orchard Pavilion", "Evening Chic", "Bengaluru, Karnataka")
            )
        ),
        WeddingTemplate(
            id = "ivory_floral_pro",
            name = "Atelier Botanical Suite",
            subtitle = "Editorial couture stationery with scratch-to-reveal date",
            culture = TemplateCulture.CLASSIC_FLORAL,
            tier = "pro",
            artworkRes = R.drawable.img_tpl_ivory_floral,
            primaryHex = "#5A2A3B",
            accentHex = "#C49A52",
            surfaceHex = "#FDFBF7",
            defaultOpeningStyle = "envelope",
            defaultBlessing = "Request the pleasure of your company",
            defaultBride = "Rhea",
            defaultGroom = "Siddharth",
            defaultVenue = "Sula Vineyard Amphitheatre, Nashik",
            defaultMapQuery = "Sula Vineyards, Nashik, Maharashtra",
            defaultWelcome = "Come celebrate love among the vines with heartfelt vows, fine dining, and dancing under the twilight sky.",
            defaultEvents = listOf(
                CeremonyEvent("Sunset Soiree", "19 Feb 2027", "5:30 PM", "Vineyard Deck", "Champagne Linen", "Sula Vineyards, Nashik"),
                CeremonyEvent("Ceremony & Vows", "20 Feb 2027", "4:00 PM", "Rosewood Lawn", "Garden Formal", "Sula Vineyards, Nashik"),
                CeremonyEvent("Starlight Reception", "20 Feb 2027", "8:00 PM", "Cellar Ballroom", "Black Tie Optional", "Sula Vineyards, Nashik")
            )
        ),
        WeddingTemplate(
            id = "destination_sunset_pro",
            name = "Golden Horizon Udaipur",
            subtitle = "Minimalist sunset lakeside mandap for destination weddings",
            culture = TemplateCulture.DESTINATION,
            tier = "pro",
            artworkRes = R.drawable.img_tpl_destination_sunset,
            primaryHex = "#7A3B28",
            accentHex = "#C8953E",
            surfaceHex = "#FBF5EE",
            defaultOpeningStyle = "curtain",
            defaultBlessing = "Two souls, one unforgettable destination celebration",
            defaultBride = "Diya",
            defaultGroom = "Dev",
            defaultVenue = "Leela Lakeside Pavilion, Udaipur",
            defaultMapQuery = "The Leela Palace, Udaipur, Rajasthan",
            defaultWelcome = "Pack your festive finest and join us by the lake for three sun-drenched days of music, warmth, and togetherness.",
            defaultEvents = listOf(
                CeremonyEvent("Poolside Sundowner", "26 Nov 2027", "4:30 PM", "Sunset Pier", "Resort Chic", "The Leela Palace, Udaipur"),
                CeremonyEvent("Lakeside Pheras", "27 Nov 2027", "5:00 PM", "Terrace Mandap", "Ivory & Gold", "The Leela Palace, Udaipur"),
                CeremonyEvent("After-Party Gala", "27 Nov 2027", "9:00 PM", "Marble Courtyard", "Metallic Glam", "The Leela Palace, Udaipur")
            )
        )
    )

    fun byId(templateId: String): WeddingTemplate =
        templates.firstOrNull { it.id == templateId } ?: templates.first()

    fun createDraftFromTemplate(userId: String, template: WeddingTemplate): WeddingInvitation =
        WeddingInvitation(
            id = "",
            userId = userId,
            templateId = template.id,
            templateTier = template.tier,
            paid = false,
            brideName = template.defaultBride,
            groomName = template.defaultGroom,
            familyBlessing = template.defaultBlessing,
            weddingDateMillis = System.currentTimeMillis() + 45L * 24L * 60L * 60L * 1000L,
            weddingDateLabel = "18 December 2026",
            openingStyle = template.defaultOpeningStyle,
            primaryVenueName = template.defaultVenue,
            primaryVenueMapQuery = template.defaultMapQuery,
            welcomeMessage = template.defaultWelcome,
            coverPhotoUri = null,
            showCountdown = true,
            showScratchDate = true,
            showRsvpSection = true,
            events = template.defaultEvents
        )
}
