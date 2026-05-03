import { Router, type IRouter } from "express";
import healthRouter from "./health";
import humanizeRouter from "./humanize";

const router: IRouter = Router();

router.use(healthRouter);
router.use(humanizeRouter);

export default router;
