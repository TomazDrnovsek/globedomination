import * as T from 'three'
import { build } from './models'
import { cargo } from '../action/art'
import type { World } from './world'

// Photograph the actual miniatures once, just as Action does for the Armory.
// This uses the existing renderer before the first frame and keeps no GPU copies.
export function orderArt(world: World) {
  const renderer = world.renderer
  const scene = new T.Scene()
  const key = new T.DirectionalLight(0xffefd7, 2.8)
  key.position.set(-1, 2, 3)
  const rim = new T.DirectionalLight(0xc5f4ff, 3.2)
  rim.position.set(1, 1, -2)
  scene.add(key, rim, new T.HemisphereLight(0xffffff, 0x899cff, 2))
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 10)
  const clay = new T.MeshLambertMaterial({ vertexColors: true })
  const shots = [
    ['move', new T.Mesh(build('leader', 0), clay), 0.5, 0.55, -0.5, 0.1],
    ['air', new T.Mesh(build('plane', 0), clay), 1.12, 0, 2.4, 1.08],
    ['fort', new T.Mesh(build('fort', 0), clay), 1.25, 0.25, 0.45, 0.58],
    ['fire', cargo(0), 0.62, 0, 0.23, 0.1],
    ['nuke', cargo(19), 0.62, 0, 0.23, 0.1],
  ] as const
  renderer.setSize(112, 112, false)
  for (const [id, model, extent, y, angle, tilt] of shots) {
    camera.zoom = 1 / extent
    camera.position.set(0, y, 4)
    camera.lookAt(0, y, 0)
    camera.updateProjectionMatrix()
    model.rotation.set(tilt, angle, id === 'fire' || id === 'nuke' ? -0.63 : 0)
    scene.add(model)
    renderer.render(scene, camera)
    const image = new Image()
    image.alt = ''
    image.src = renderer.domElement.toDataURL()
    document.querySelector('#bar #' + id + ' svg')!.replaceWith(image)
    scene.remove(model)
    model.geometry.dispose()
    if (model.material !== clay) model.material.dispose()
  }
  clay.dispose()
  world.resize()
}
