import { createStartHandler, defaultRenderFn } from '@tanstack/react-router-start'
import { createRouter } from './router'

export const createStart = () => {
  return createStartHandler({
    createRouter,
    renderFn: defaultRenderFn,
  })
}

export const startInstance = createStart()
