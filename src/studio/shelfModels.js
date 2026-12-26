import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

// Also used by the cards' viewer (components/room/stages/viewer.js), so the loader and its decoder
// are built into this one file: see loadCamera.js for what Safari does when they're separate.
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)

export async function loadKeepsake(src) {
  const { scene } = await loader.loadAsync(src)
  return scene
}
