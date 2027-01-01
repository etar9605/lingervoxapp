// "three" as the meadow sees it: Clay fills in light uniforms and shadow code that Three.js expects a shader to bring itself.
export * from "three-real";
import * as T from "three-real";
const SHADOW_VERTEX = `{ vec4 worldPosition = vec4((vec4(mvPosition.xyz - viewMatrix[3].xyz, 0.0) * viewMatrix).xyz, 1.0);
#include <shadowmap_vertex>
}`;
/** The shadow twin is never lit, but the code it shares with the real material names the lamps. */
const NO_LAMPS = `
struct PointLight { vec3 position; vec3 color; float distance; float decay; }; PointLight pointLights[1];
struct DirectionalLight { vec3 direction; vec3 color; }; DirectionalLight directionalLights[1];
struct HemisphereLight { vec3 direction; vec3 skyColor; vec3 groundColor; }; HemisphereLight hemisphereLights[1];
vec3 getHemisphereLightIrradiance(const in HemisphereLight l, const in vec3 n) { return vec3(0.0); }
`;
export class ShaderMaterial extends T.ShaderMaterial {
    constructor(p = {}) {
        // `cast` is a reserved word in a browser's GLSL, and lit vertex shaders need <common>.
        const tidy = (t) => t?.replace(/\bcast\b/g, "casts");
        p = { ...p, vertexShader: tidy(p.vertexShader), fragmentShader: tidy(p.fragmentShader) };
        if (p.lights && !p.vertexShader.includes("#include <common>")) { p.vertexShader = "#include <common>\n" + p.vertexShader; }
        // The sky lies on the far plane, which is 1 here and 0 in Clay's reversed depth.
        p.vertexShader = p.vertexShader?.replace("gl_Position = vec4(position.xy, 0.0, 1.0); // The far plane", "gl_Position = vec4(position.xy, 1.0, 1.0); // The far plane");
        // In Clay the matrix of an instance is already part of modelMatrix.
        if (p.vertexShader?.includes("modelMatrix")) { p.vertexShader = "#ifdef USE_INSTANCING\n#define modelMatrix (modelMatrix * instanceMatrix)\n#endif\n" + p.vertexShader; }
        const raw = { ...p };
        if (p.lights) { p = { ...p, uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.lights), ...p.uniforms }, vertexShader: p.vertexShader.replace("#include <shadowmap_vertex>", SHADOW_VERTEX) }; }
        // Clay hands the shader the vertex colours by itself.
        if (/\bcolor\.rgb/.test(p.vertexShader ?? "")) { p = { ...p, vertexColors: true }; raw.vertexColors = true; }
        super(p);
        this.source = raw;
    }
    /** The same shape seen from the sun. Without this Three.js would cast the shadow of the unmoved mesh. */
    depthTwin() {
        if (this.twin) { return this.twin; }
        const { source: s } = this, clean = (t) => t.replace(/#include <shadowmap_(vertex|pars_vertex|pars_fragment)>/g, "").replace("#include <shadowmask_pars_fragment>", "float getShadowMask() { return 1.0; }").replace("#include <lights_pars_begin>", NO_LAMPS).replace(/NUM_(POINT|DIR|HEMI)_LIGHTS/g, "0");
        return this.twin = new T.ShaderMaterial({ uniforms: this.uniforms, vertexColors: s.vertexColors ?? false, vertexShader: clean(s.vertexShader), fragmentShader: clean(s.fragmentShader), side: this.side, blending: T.NoBlending });
    }
}
