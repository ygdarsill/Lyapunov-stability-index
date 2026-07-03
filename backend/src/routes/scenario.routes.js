import { Router } from 'express'
import { listScenarios, getHistory } from '../controllers/scenario.controller.js'
const router = Router()
router.get('/',          listScenarios)
router.get('/:scenario', getHistory)
export default router
