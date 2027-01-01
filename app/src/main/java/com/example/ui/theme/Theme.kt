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
    primary = ObsidianPlum,
    onPrimary = Color(0xFFFFFDFB),
    primaryContainer = ObsidianPlumSoft,
    onPrimaryContainer = OnObsidianContainer,
    secondary = ChampagneGold,
    onSecondary = Color(0xFFFFFDFB),
    secondaryContainer = ChampagneMist,
    onSecondaryContainer = OnChampagneMist,
    tertiary = SageEmerald,
    onTertiary = Color(0xFFFFFDFB),
    tertiaryContainer = SageContainer,
    onTertiaryContainer = OnSageContainer,
    background = AlabasterCanvas,
    onBackground = InkPrimary,
    surface = PorcelainSurface,
    onSurface = InkPrimary,
    surfaceVariant = SoftSandSurface,
    onSurfaceVariant = InkSecondary,
    outline = HairlineWarmBorder,
    outlineVariant = Color(0xFFEEE8E1),
    error = SoftRoseError,
    errorContainer = SoftRoseErrorContainer
)

private val OvidSiDarkColorScheme = darkColorScheme(
    primary = RoseChampagneDarkPrimary,
    onPrimary = OnRoseChampagneDarkPrimary,
    primaryContainer = NightPrimaryContainer,
    onPrimaryContainer = OnNightPrimaryContainer,
    secondary = SatinGoldDark,
    onSecondary = Color(0xFF2B1D06),
    secondaryContainer = NightChampagneContainer,
    onSecondaryContainer = OnNightChampagneContainer,
    tertiary = MintSageDark,
    onTertiary = Color(0xFF0A2E22),
    tertiaryContainer = NightSageContainer,
    onTertiaryContainer = OnNightSageContainer,
    background = NightCanvas,
    onBackground = NightInkPrimary,
    surface = NightSurface,
    onSurface = NightInkPrimary,
    surfaceVariant = NightSurfaceElevated,
    onSurfaceVariant = NightInkSecondary,
    outline = NightHairlineBorder,
    outlineVariant = Color(0xFF2A2429)
)

val OvidSiShapes = Shapes(
    extraSmall = RoundedCornerShape(10.dp),
    small = RoundedCornerShape(14.dp),
    medium = RoundedCornerShape(20.dp),
    large = RoundedCornerShape(26.dp),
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
