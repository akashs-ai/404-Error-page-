import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';

/**
 * 192m periodic canyon span (3x the 64m shader repeat span) so baked camera
 * keyframes stay 1:1 aligned with the botanical vertex shader terrain curves.
 */
export const CAMERA_PATH_07_SPAN = 192;
export const CAMERA_PATH_07_START_Z = -16.32;
export const CAMERA_PATH_07_TRAVEL_Z = 144;
export const CAMERA_PATH_07_DURATION = 10;

export function canyonCurveX(z: number): number {
  const theta = (z / CAMERA_PATH_07_SPAN) * Math.PI * 2;
  return Math.sin(theta * 2) * 3.8 + Math.cos(theta) * 1.9;
}

export function canyonPathY(z: number): number {
  const theta = (z / CAMERA_PATH_07_SPAN) * Math.PI * 2;
  return -0.65 + Math.sin(theta * 2) * 0.24;
}

/**
 * Bakes the winding Fernhollow canyon camera flight into an in-memory binary
 * GLTF/GLB buffer (equivalent to `camera-path07.glb`) with a PerspectiveCamera
 * rig and position + quaternion AnimationClip tracks.
 */
export async function buildCameraPath07Glb(): Promise<ArrayBuffer> {
  const steps = 64;
  const times = new Float32Array(steps + 1);
  const positions = new Float32Array((steps + 1) * 3);
  const quaternions = new Float32Array((steps + 1) * 4);

  const exportScene = new THREE.Scene();
  const pathCamera = new THREE.PerspectiveCamera(62, 16 / 9, 0.1, 140);
  pathCamera.name = 'CameraPath07';
  exportScene.add(pathCamera);

  const lookTarget = new THREE.Vector3();

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    times[i] = t * CAMERA_PATH_07_DURATION;

    const z = CAMERA_PATH_07_START_Z - t * CAMERA_PATH_07_TRAVEL_Z;
    const x = canyonCurveX(z);
    const y = canyonPathY(z);

    const lookZ = z - 16;
    const lookX = canyonCurveX(lookZ);
    const lookY = canyonPathY(lookZ) - 0.35;

    pathCamera.position.set(x, y, z);
    lookTarget.set(lookX, lookY, lookZ);
    pathCamera.lookAt(lookTarget);
    pathCamera.updateMatrix();

    positions[i * 3] = pathCamera.position.x;
    positions[i * 3 + 1] = pathCamera.position.y;
    positions[i * 3 + 2] = pathCamera.position.z;

    quaternions[i * 4] = pathCamera.quaternion.x;
    quaternions[i * 4 + 1] = pathCamera.quaternion.y;
    quaternions[i * 4 + 2] = pathCamera.quaternion.z;
    quaternions[i * 4 + 3] = pathCamera.quaternion.w;
  }

  pathCamera.position.set(positions[0], positions[1], positions[2]);
  pathCamera.quaternion.set(quaternions[0], quaternions[1], quaternions[2], quaternions[3]);

  const posTrack = new THREE.VectorKeyframeTrack(
    'CameraPath07.position',
    times,
    positions
  );
  const quatTrack = new THREE.QuaternionKeyframeTrack(
    'CameraPath07.quaternion',
    times,
    quaternions
  );

  const clip = new THREE.AnimationClip(
    'CameraPath07Flight',
    CAMERA_PATH_07_DURATION,
    [posTrack, quatTrack]
  );

  const exporter = new GLTFExporter();
  const result = await new Promise<ArrayBuffer>((resolve, reject) => {
    exporter.parse(
      exportScene,
      (output) => {
        if (output instanceof ArrayBuffer) {
          resolve(output);
        } else {
          reject(new Error('Expected binary GLB ArrayBuffer for camera-path07.glb'));
        }
      },
      (err) => {
        reject(err instanceof Error ? err : new Error(String(err)));
      },
      { binary: true, animations: [clip] }
    );
  });

  return result;
}
