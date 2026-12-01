package com.example.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp

private val OvidSiLightColorScheme = lightColorScheme(
    primary = BurgundyPrimary,
    onPrimary = Color(0xFFFFFDF9),
    primaryContainer = BurgundySoftContainer,
    onPrimaryContainer = OnBurgundyContainer,
    secondary = AntiqueGold,
    onSecondary = Color(0xFFFFFDF9),
    secondaryContainer = ChampagneContainer,
    onSecondaryContainer = OnChampagne,
    tertiary = EmeraldHeritage,
    onTertiary = Color(0xFFFFFDF9),
    tertiaryContainer = EmeraldContainer,
    onTertiaryContainer = OnEmeraldContainer,
    background = IvoryParchment,
    onBackground = EspressoInk,
    surface = AlabasterSurface,
    onSurface = EspressoInk,
    surfaceVariant = WarmSurfaceVariant,
    onSurfaceVariant = MutedTaupe,
    outline = HairlineGoldOutline,
    outlineVariant = Color(0xFFECE2D0)
)

private val OvidSiDarkColorScheme = darkColorScheme(
    primary = BlushGoldPrimary,
    onPrimary = OnBlushGoldPrimary,
    primaryContainer = BurgundyPrimary,
    onPrimaryContainer = Color(0xFFFFE6EC),
    secondary = RoseGoldLight,
    onSecondary = Color(0xFF3A2504),
    secondaryContainer = Color(0xFF563B0E),
    onSecondaryContainer = ChampagneContainer,
    tertiary = Color(0xFF8BD4B4),
    onTertiary = Color(0xFF043825),
    tertiaryContainer = EmeraldHeritage,
    onTertiaryContainer = EmeraldContainer,
    background = DarkObsidianPlum,
    onBackground = WarmIvoryText,
    surface = DarkVelvetSurface,
    onSurface = WarmIvoryText,
    surfaceVariant = DarkSurfaceVariant,
    onSurfaceVariant = MutedRoseText,
    outline = DarkOutline,
    outlineVariant = Color(0xFF3D2730)
)

val OvidSiShapes = Shapes(
    extraSmall = RoundedCornerShape(8.dp),
    small = RoundedCornerShape(12.dp),
    medium = RoundedCornerShape(18.dp),
    large = RoundedCornerShape(24.dp),
    extraLarge = RoundedCornerShape(32.dp)
)

@Composable
fun OvidSiTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    content: @Composable () -> Unit
) {
    val colorScheme = if (darkTheme) OvidSiDarkColorScheme else OvidSiLightColorScheme

    MaterialTheme(
        colorScheme = colorScheme,
        typography = OvidSiTypography,
        shapes = OvidSiShapes,
        content = content
    )
}
