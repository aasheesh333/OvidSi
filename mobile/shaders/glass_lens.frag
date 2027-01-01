#version 460 core
// Rounded-rectangle glass lens for ImageFilter.shader inside a BackdropFilter.
// All lengths are in backdrop pixels (physical px), y pointing down.
#include <flutter/runtime_effect.glsl>

precision highp float;

// Engine contract: the first float uniform is a vec2 (size of the bound
// texture) and the first sampler is the filter input. Never set either.
uniform vec2 uSize;      // floats 0-1    set by the engine
uniform vec4 uRect;      // floats 2-5    left, top, width, height
uniform vec4 uLens;      // floats 6-9    corner radius, bevel width, max shift, frost radius
uniform vec4 uLight;     // floats 10-13  direction to the light (x, y), rim strength, rim width
uniform vec4 uOptics;    // floats 14-17  chromatic split, saturation, edge shade, magnification
uniform vec4 uTint;      // floats 18-21  straight rgb, amount
uniform vec4 uTone;      // floats 22-25  dimming of bright areas, unused, unused, unused
uniform sampler2D uBackdrop;

out vec4 fragColor;

const int kTaps = 12;

vec3 backdrop(vec2 px) {
  vec2 uv = clamp(px, vec2(0.5), uSize - 0.5) / uSize;
#ifdef IMPELLER_TARGET_OPENGLES
  uv.y = 1.0 - uv.y;  // render targets are bottom-up on the GLES backend
#endif
  return texture(uBackdrop, uv).rgb;
}

// Signed distance to a rounded rectangle; negative inside.
float sdRoundRect(vec2 p, vec2 halfSize, float r) {
  vec2 q = abs(p) - halfSize + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

// Outward unit normal: the gradient of sdRoundRect.
vec2 normalRoundRect(vec2 p, vec2 halfSize, float r) {
  vec2 q = abs(p) - halfSize + r;
  vec2 s = vec2(p.x < 0.0 ? -1.0 : 1.0, p.y < 0.0 ? -1.0 : 1.0);
  vec2 corner = max(q, 0.0);
  float len = length(corner);
  vec2 n = len > 1e-4 ? corner / len : (q.x > q.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0));
  return s * n;
}

// One reading through the glass. Red and blue bend a little less and a little
// more than green, and only where the glass bends light at all.
vec3 through(vec2 q, vec2 split) {
  vec3 c = backdrop(q);
  if (dot(split, split) > 0.06) {
    c.r = backdrop(q + split).r;
    c.b = backdrop(q - split).b;
  }
  return c;
}

vec3 shade(vec2 px, vec2 p, vec2 halfSize, float radius, float d) {
  vec2 n = normalRoundRect(p, halfSize, radius);

  // e is 1 at the edge, 0 at the inner end of the bevel and everywhere further in.
  float bevel = max(min(uLens.y, radius), 1.0);
  float e = clamp(1.0 + d / bevel, 0.0, 1.0);
  // Quarter-circle bevel: steep at the rim, zero value and zero slope inside.
  float bend = 1.0 - sqrt(max(1.0 - e * e, 0.0));
  // Inward shift, never past the centre line, so a lens only ever reads itself.
  float shift = bend * min(uLens.z, min(halfSize.x, halfSize.y));

  vec2 split = n * shift * uOptics.x;
  vec2 base = px - p * (1.0 - 1.0 / max(uOptics.w, 1.0)) - n * shift;
  vec3 col = vec3(0.0);
  if (uLens.w < 0.5) {
    col = through(base, split);
  } else {
    for (int i = 0; i < kTaps; i++) {
      float a = float(i) * 2.39996323;
      vec2 spread = vec2(cos(a), sin(a)) * sqrt((float(i) + 0.5) / float(kTaps));
      col += through(base + spread * uLens.w, split);
    }
    col /= float(kTaps);
  }

  float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(luma), col, uOptics.y);
  // Bright parts are dimmed most, so text stays readable over white and dark scenes keep their depth.
  col /= 1.0 + uTone.x * max(luma, 0.0);
  col = mix(col, uTint.rgb, uTint.a);

  // Directional light: a soft shade over the bevel and a thin specular rim,
  // brightest facing the light with a weaker echo on the opposite wall.
  float facing = dot(n, normalize(uLight.xy));
  col += uOptics.z * facing * e * e;
  float rim = 1.0 - smoothstep(0.0, uLight.w, -d);
  float lit = pow(max(facing, 0.0), 2.0) + 0.45 * pow(max(-facing, 0.0), 2.0) + 0.10;
  col = mix(col, vec3(1.0), clamp(rim * lit * uLight.z, 0.0, 1.0));

  return clamp(col, 0.0, 1.0);
}

void main() {
  vec2 px = FlutterFragCoord().xy;
  vec2 halfSize = uRect.zw * 0.5;
  vec2 p = px - uRect.xy - halfSize;
  float radius = min(uLens.x, min(halfSize.x, halfSize.y));
  float d = sdRoundRect(p, halfSize, radius);
  float coverage = clamp(0.5 - d, 0.0, 1.0);  // one-pixel antialiased edge
  vec4 result = vec4(0.0);
  if (coverage > 0.0) {
    result = vec4(shade(px, p, halfSize, radius, d) * coverage, coverage);  // premultiplied
  }
  fragColor = result;
}
