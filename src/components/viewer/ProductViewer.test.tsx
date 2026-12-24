import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useEffect, useImperativeHandle } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { braise } from '@/data/collection'
import * as device from '@/services/deviceCapability'
import { setInView, setReducedMotion } from '@/test/setup'
import { ProductViewer } from './ProductViewer'
import type { ViewerCanvasProps } from './ViewerCanvas'

// jsdom has no WebGL. e2e/ covers the real scene in a real browser; this
// stand-in lets the tests decide when 3D is ready and when it breaks.
const scene = vi.hoisted(() => ({
  mounts: 0,
  props: null as ViewerCanvasProps | null,
  handle: { goTo: vi.fn(), rotateBy: vi.fn(), zoomBy: vi.fn() },
}))
vi.mock('./ViewerCanvas', () => ({
  default: function FakeCanvas(props: ViewerCanvasProps) {
    useImperativeHandle(props.handle, () => scene.handle)
    useEffect(() => {
      scene.mounts += 1
    }, [])
    useEffect(() => {
      scene.props = props
    })
    return <div data-testid="scene" />
  },
}))

const strong: device.DeviceCapability = {
  webgl: true,
  capable: true,
  saveData: false,
  quality: 'medium',
}

async function open(capability = strong) {
  const measure = vi.spyOn(device, 'getDeviceCapability').mockResolvedValue(capability)
  const view = render(<ProductViewer product={braise} variantId="ruby" />)
  return { measure, ...view }
}
const scrollIntoView = async () => {
  await act(async () => setInView(true))
  // The page counts as settled at the first quiet moment.
  await act(async () => new Promise((resolve) => setTimeout(resolve, 260)))
}
const finishLoading = () => act(async () => scene.props?.onReady())
const photo = () => screen.getByRole('img', { hidden: true })

beforeEach(() => {
  scene.mounts = 0
  scene.props = null
})

describe('ProductViewer', () => {
  it('shows the photo at once, with its size reserved', async () => {
    await open()
    expect(photo()).toHaveAttribute('width', '1800')
    expect(photo()).toHaveAttribute('height', '1200')
    expect(photo()).toHaveAccessibleName(/Braise, a cocktail ring with ruby/)
  })

  it('does not measure the device or load 3D before it is in view', async () => {
    const { measure } = await open()
    await act(async () => new Promise((resolve) => setTimeout(resolve, 260)))
    expect(measure).not.toHaveBeenCalled()
    expect(scene.mounts).toBe(0)

    await scrollIntoView()
    expect(measure).toHaveBeenCalled()
    expect(await screen.findByTestId('scene')).toBeInTheDocument()
  })

  it('keeps the photo until the 3D scene is ready, then hands over', async () => {
    const { container } = await open()
    await scrollIntoView()
    expect(screen.getByRole('progressbar')).toBeInTheDocument()
    expect(container.firstChild).toHaveAttribute('data-mode', 'photos')

    await finishLoading()
    expect(container.firstChild).toHaveAttribute('data-mode', '3d')
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
  })

  it('stops drawing while scrolled away, without unloading', async () => {
    await open()
    await scrollIntoView()
    await finishLoading()
    await act(async () => setInView(false))
    expect(scene.props?.active).toBe(false)
    expect(scene.mounts).toBe(1)
  })

  it('moves the camera from the buttons', async () => {
    await open()
    await scrollIntoView()
    await finishLoading()
    await userEvent.click(screen.getByRole('button', { name: 'Stone' }))
    expect(scene.handle.goTo).toHaveBeenCalledWith(expect.objectContaining({ id: 'close' }))
    await userEvent.click(screen.getByRole('button', { name: 'Turn right' }))
    expect(scene.handle.rotateBy).toHaveBeenCalledWith(30)
    expect(screen.getByRole('button', { name: 'Stone' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('offers photos from every angle when there is no WebGL', async () => {
    await open({ ...strong, webgl: false, capable: false })
    await scrollIntoView()
    expect(scene.mounts).toBe(0)
    expect(screen.getByText(/can’t show 3D/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Open in 3D' })).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Top' }))
    expect(photo()).toHaveAccessibleName(/from above/)
  })

  it('waits for permission when the visitor prefers less motion', async () => {
    setReducedMotion(true)
    await open()
    await scrollIntoView()
    expect(scene.mounts).toBe(0)
    await userEvent.click(screen.getByRole('button', { name: 'Open in 3D' }))
    expect(await screen.findByTestId('scene')).toBeInTheDocument()
    expect(scene.props?.reducedMotion).toBe(true)
  })

  it('returns to the photo when 3D breaks, and can try again', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    await open()
    await scrollIntoView()
    await finishLoading()
    await act(async () => scene.props?.onError(new Error('Lost')))
    expect(screen.queryByTestId('scene')).not.toBeInTheDocument()
    expect(photo()).toBeVisible()

    await userEvent.click(screen.getByRole('button', { name: 'Try 3D again' }))
    expect(await screen.findByTestId('scene')).toBeInTheDocument()
  })

  it('goes back to the photo of the angle on screen', async () => {
    await open()
    await scrollIntoView()
    await finishLoading()
    await userEvent.click(screen.getByRole('button', { name: 'Side' }))
    await userEvent.click(screen.getByRole('button', { name: 'Show photos' }))
    expect(photo()).toHaveAccessibleName(/from the side/)
    expect(screen.queryByTestId('scene')).not.toBeInTheDocument()
  })
})
