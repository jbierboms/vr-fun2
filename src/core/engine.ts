import * as THREE from 'three';
import { audio } from './audio'; import { isTouch } from './device';
export interface Mood { top: string; bottom: string; fog?: [number, number]; sun?: number; sunColor?: string; sunDir?: [number, number, number]; amb?: number; ambSky?: string; ambGround?: string; shadow?: number }

export class Engine {
  renderer: THREE.WebGLRenderer; scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(70, 1, .05, 400);
  /** Spieler-Rig: Kamera und Haende haengen darunter, Verschieben/Skalieren bewegt den Spieler. */
  rig = new THREE.Group(); sun = new THREE.DirectionalLight('#fff', 2); hemi = new THREE.HemisphereLight('#fff', '#888', 1); sky: THREE.Mesh;
  onFrame: (dt: number) => void = () => {}; onXR: (on: boolean) => void = () => {}; time = 0; private last = 0; fps = 0; xrOk = false; /** Bilder seit Sitzungsbeginn; die ersten Posen sind noch ungueltig */ xrFrames = 0;
  /** Controller muessen vor Sitzungsbeginn existieren, sonst ordnet three.js sie nicht zu. */
  rays: THREE.Object3D[] = []; grips: THREE.Object3D[] = []; sources: (XRInputSource | null)[] = [null, null];
  renderOverride: (() => boolean) | null = null;
  constructor(canvas: HTMLCanvasElement) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(devicePixelRatio, isTouch ? 1.5 : 1.75)); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.xr.enabled = true; r.xr.setReferenceSpaceType('local-floor');
    this.scene.add(this.rig, this.sun, this.sun.target, this.hemi); this.rig.add(this.camera); this.sun.castShadow = true; this.sun.shadow.mapSize.setScalar(isTouch ? 1024 : 2048); this.sun.shadow.bias = -.0006; this.sun.shadow.normalBias = .03;
    const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() } },
      vertexShader: 'varying float h; void main(){ h=normalize(position).y; vec4 p=projectionMatrix*vec4(mat3(modelViewMatrix)*position,1.); gl_Position=p.xyww; }',
      fragmentShader: 'uniform vec3 a,b; varying float h; void main(){ gl_FragColor=vec4(mix(b,a,smoothstep(-.05,.55,h)),1.);\n#include <colorspace_fragment>\n}' });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(10, 16, 12), mat); this.sky.frustumCulled = false; this.sky.renderOrder = -10; this.scene.add(this.sky);
    for (const i of [0, 1]) { const c = r.xr.getController(i), g = r.xr.getControllerGrip(i); this.rig.add(c, g); this.rays.push(c); this.grips.push(g); c.addEventListener('connected', (ev: any) => { this.sources[i] = ev.data; }); c.addEventListener('disconnected', () => { this.sources[i] = null; }); }
    addEventListener('resize', () => this.resize()); this.resize();
    r.xr.addEventListener('sessionstart', () => { r.xr.setFoveation(1); this.xrFrames = 0; this.onXR(true); }); r.xr.addEventListener('sessionend', () => { this.camera.position.set(0, 0, 0); this.camera.quaternion.identity(); this.resize(); this.onXR(false); });
    r.setAnimationLoop(t => this.frame(t));
    if (navigator.xr) navigator.xr.isSessionSupported('immersive-vr').then(ok => { this.xrOk = ok; dispatchEvent(new Event('xrok')); }).catch(() => {});
  }
  get inXR() { return this.renderer.xr.isPresenting; }
  resize() { if (this.inXR) return; const w = innerWidth, h = innerHeight; this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.fov = 70; this.camera.updateProjectionMatrix(); }
  async enterXR() { if (!navigator.xr || this.inXR) return; const s = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'], optionalFeatures: ['bounded-floor'] }); await this.renderer.xr.setSession(s); }
  async exitXR() { await this.renderer.xr.getSession()?.end(); }
  mood(m: Mood) {
    const u = (this.sky.material as THREE.ShaderMaterial).uniforms; u.a.value.set(m.top); u.b.value.set(m.bottom);
    this.scene.fog = m.fog ? new THREE.Fog(m.bottom, m.fog[0], m.fog[1]) : null; this.sun.intensity = m.sun ?? 2.2; this.sun.color.set(m.sunColor ?? '#fff1d6');
    this.hemi.intensity = m.amb ?? 1.5; this.hemi.color.set(m.ambSky ?? '#cfe4ff'); this.hemi.groundColor.set(m.ambGround ?? '#8f8270');
    const d = m.sunDir ?? [.5, 1, .35], s = m.shadow ?? 14, c = this.sun.shadow.camera; this.sun.position.set(d[0], d[1], d[2]).multiplyScalar(s * 1.6); this.sun.target.position.set(0, 0, 0);
    c.left = c.bottom = -s; c.right = c.top = s; c.near = .5; c.far = s * 5; c.updateProjectionMatrix(); this.sun.castShadow = this.sun.intensity > 0; this.sun.shadow.needsUpdate = true;
  }
  private frame(t: number) {
    const dt = Math.min((t - this.last) / 1000 || .016, .1); this.last = t; this.time += dt; this.fps = this.fps * .95 + .05 / Math.max(dt, .001);
    this.onFrame(dt);
    const p = new THREE.Vector3(), q = new THREE.Quaternion(); this.camera.updateWorldMatrix(true, false); this.camera.getWorldPosition(p); this.camera.getWorldQuaternion(q); audio.listen(p, q);
    if (!this.renderOverride?.()) this.renderer.render(this.scene, this.camera);
    if (this.inXR) this.xrFrames++;
  }
}
