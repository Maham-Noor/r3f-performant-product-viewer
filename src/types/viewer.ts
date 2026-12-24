/** How much detail a device gets. */
export type Quality = 'high' | 'medium' | 'low'

/** A camera position. Angles are in degrees; the model is 2 units long. */
export type ViewerView = {
  id: string
  label: string
  /** Around the product: 0 looks at it from the front of the stage. */
  azimuth: number
  /** From above (0) to eye level with the floor (90). */
  polar: number
  distance: number
  /** What the camera looks at. Defaults to the centre of the scene. */
  target?: [x: number, y: number, z: number]
}

export type ViewerVariant = {
  id: string
  label: string
  /** The variant's name inside the file's KHR_materials_variants extension. */
  gltfName: string
}

export type ModelFile = { url: string; bytes: number }

/** Everything the viewer needs to know about a product. */
export type ViewerProduct = {
  id: string
  name: string
  model: ModelFile
  /** Standing on a floor with a shadow, or floating. */
  rests: 'floor' | 'nowhere'
  /** The colour of the room, picked up by the stones and the metal. */
  room: string
  variants: ViewerVariant[]
  /** The first view is the opening one, and the one Reset returns to. */
  views: [ViewerView, ...ViewerView[]]
  /** Folder of pre-rendered images, named `<variant>-<view>-<width>.<format>`. */
  posters: string
  describe: (variant: ViewerVariant, view: ViewerView) => string
}

/** What the controls can ask the 3D scene to do. */
export type ViewerHandle = {
  goTo: (view: ViewerView) => void
  rotateBy: (degrees: number) => void
  zoomBy: (factor: number) => void
}
