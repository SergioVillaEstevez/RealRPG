import {
  DepthTexture,
  DoubleSide,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  NearestFilter,
  Object3D,
  OrthographicCamera,
  Texture,
  UnsignedIntType,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
  Scene,
} from 'three';

/** Things on this layer throw a shadow. */
const CASTS = 1;
/** Where the light comes from outdoors: the sun by day, the moon by night. */
export const SUN = { value: new Vector3(0.35, 0.8, 0.48).normalize() };
/** Shared by everything that can stand in the shade. `on` is its strength, zero for none. */
export const SHADE = {
  sMap: { value: null as Texture | null },
  sMat: { value: new Matrix4() },
  sOn: { value: 0 },
  sPix: { value: 1 / 1024 },
  /** Whether the edges are smoothed, for those who can. */
  sSoft: { value: 1 },
  sSun: SUN,
};
/** `shade(w, b)`: 0 in the sun, 1 in the shade, ignoring what stands closer than `b` metres. */
export const SHADE_GLSL = /* glsl */ `
uniform sampler2D sMap; uniform mat4 sMat; uniform float sOn, sPix, sSoft; uniform vec3 sSun;
float shade(vec3 w, float b){
  if(sOn<=0.) return 0.;
  vec3 p=(sMat*vec4(w+sSun*b,1.)).xyz;
  vec2 e=abs(p.xy-.5);
  float edge=smoothstep(.5,.42,max(e.x,e.y));
  if(edge<=0.||p.z>1.) return 0.;
  float s=0.;
  if(sSoft<.5){
    for(int i=0;i<4;i++) s+=step(texture2D(sMap,p.xy+(i==0?vec2(-.6,-.25):i==1?vec2(.25,-.6):i==2?vec2(.6,.25):vec2(-.25,.6))*sPix).r,p.z);
    return s*.25*edge*sOn;
  }
  // Each tap melts into the next pixel of the map, so that the edge is soft and not a stair.
  vec2 q=p.xy/sPix-.5, f=fract(q), a=(floor(q)+.5)*sPix;
  vec4 r0, r1;
  r0.x=step(texture2D(sMap,a+vec2(-1.,-1.)*sPix).r,p.z); r0.y=step(texture2D(sMap,a+vec2(0.,-1.)*sPix).r,p.z);
  r0.z=step(texture2D(sMap,a+vec2(1.,-1.)*sPix).r,p.z); r0.w=step(texture2D(sMap,a+vec2(-1.,0.)*sPix).r,p.z);
  r1.x=step(texture2D(sMap,a).r,p.z); r1.y=step(texture2D(sMap,a+vec2(1.,0.)*sPix).r,p.z);
  r1.z=step(texture2D(sMap,a+vec2(-1.,1.)*sPix).r,p.z); r1.w=step(texture2D(sMap,a+vec2(0.,1.)*sPix).r,p.z);
  float s8=step(texture2D(sMap,a+vec2(1.,1.)*sPix).r,p.z);
  vec3 kx=vec3(1.-f.x,1.,f.x)*.5, ky=vec3(1.-f.y,1.,f.y)*.5;
  s=dot(kx,vec3(r0.xyz))*ky.x+dot(kx,vec3(r0.w,r1.xy))*ky.y+dot(kx,vec3(r1.zw,s8))*ky.z;
  return s*edge*sOn;
}`;

/** Marks something as solid to the light. Outlines are left out: they would only fatten it. */
export function casts(o: Object3D, ink?: unknown) {
  o.traverse((x) => {
    const m = x as Mesh;
    if (!m.isMesh || m.material === ink || m.userData['ink']) return;
    if ((m.material as MeshBasicMaterial).transparent) return;
    m.layers.enable(CASTS);
  });
}

/** One light over the land around the hunter. */
export class Shade {
  private readonly cam: OrthographicCamera;
  private readonly rt: WebGLRenderTarget;
  private readonly flat = new MeshBasicMaterial({ side: DoubleSide, colorWrite: false });
  private frame = 0;
  constructor(
    private readonly size: number,
    private readonly every: number,
    /** Half the side of the land it covers. */
    private readonly half: number,
  ) {
    this.cam = new OrthographicCamera(-half, half, half, -half, 1, 150);
    this.cam.layers.set(CASTS);
    this.rt = new WebGLRenderTarget(size, size);
    const d = (this.rt.depthTexture = new DepthTexture(size, size, UnsignedIntType));
    d.minFilter = d.magFilter = NearestFilter;
    this.rt.texture.minFilter = this.rt.texture.magFilter = NearestFilter;
    this.rt.texture.generateMipmaps = false;
    SHADE.sPix.value = 1 / size;
  }
  /** `ahead` is the middle of what is seen. */
  draw(gl: WebGLRenderer, scene: Scene, ahead: Vector3, strength: number) {
    SHADE.sOn.value = strength;
    if (strength <= 0) return;
    // The first one cannot wait: what is there may belong to another stage.
    const mine = SHADE.sMap.value === this.rt.depthTexture;
    if (mine && this.frame++ % this.every) return;
    const { cam, half, size } = this;
    cam.position.copy(ahead).addScaledVector(SUN.value, 75);
    cam.lookAt(ahead);
    cam.updateMatrixWorld();
    // In steps of whole pixels, or the edges would shiver when walking.
    const step = (half * 2) / size;
    const p = ahead
      .clone()
      .applyMatrix4(cam.matrixWorldInverse.makeRotationFromEuler(cam.rotation).invert());
    const [dx, dy] = [p.x - Math.round(p.x / step) * step, p.y - Math.round(p.y / step) * step];
    cam.translateX(-dx);
    cam.translateY(-dy);
    cam.updateMatrixWorld();
    const old = { rt: gl.getRenderTarget(), over: scene.overrideMaterial, fog: scene.fog };
    scene.overrideMaterial = this.flat;
    scene.fog = null;
    gl.setRenderTarget(this.rt);
    gl.clear();
    gl.render(scene, cam);
    gl.setRenderTarget(old.rt);
    scene.overrideMaterial = old.over;
    scene.fog = old.fog;
    SHADE.sMat.value
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(cam.projectionMatrix)
      .multiply(cam.matrixWorldInverse);
    SHADE.sMap.value = this.rt.depthTexture;
  }
  dispose() {
    SHADE.sOn.value = 0;
    SHADE.sMap.value = null;
    this.rt.depthTexture?.dispose();
    this.rt.dispose();
    this.flat.dispose();
  }
}
