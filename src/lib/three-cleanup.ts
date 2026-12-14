import * as THREE from 'three';

/**
 * Frees the GPU memory of a material and every texture it holds.
 */
function disposeMaterial(material: THREE.Material) {
  const holder = material as unknown as Record<string, unknown>;
  Object.keys(holder).forEach((key) => {
    const value = holder[key];
    if (value && (value as THREE.Texture).isTexture) {
      (value as THREE.Texture).dispose();
    }
  });
  material.dispose();
}

/**
 * Walks an object tree and disposes its geometries, materials and textures.
 */
export function disposeObject3D(root: THREE.Object3D) {
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();

    const material = (node as THREE.Mesh).material as
      | THREE.Material
      | THREE.Material[]
      | undefined;

    if (Array.isArray(material)) material.forEach(disposeMaterial);
    else if (material) disposeMaterial(material);
  });
}

/**
 * Disposes the scene contents, the renderer, and releases the WebGL context.
 * This keeps the number of live contexts flat when a playground is opened
 * and closed many times.
 */
export function releaseRenderer(
  renderer: THREE.WebGLRenderer | null | undefined,
  scene?: THREE.Scene | null,
) {
  if (scene) {
    disposeObject3D(scene);
    scene.clear();
  }
  if (!renderer) return;

  const canvas = renderer.domElement;
  renderer.dispose();
  renderer.forceContextLoss();
  if (canvas && canvas.parentNode) canvas.parentNode.removeChild(canvas);
}
