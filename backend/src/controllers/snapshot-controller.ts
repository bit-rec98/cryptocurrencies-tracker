import { Request, Response } from 'express';
import { getValidated } from '../middleware/validations';
import { SnapshotService } from '../services/snapshot-service';

/** HTTP layer for the snapshot job and the stored history. */
export class SnapshotController {
  constructor(private readonly service: SnapshotService) {}

  capture = async (_req: Request, res: Response): Promise<void> => {
    const result = await this.service.capture();
    res.status(result.status === 'captured' ? 201 : 200).json({ success: true, data: result });
  };

  history = async (_req: Request, res: Response): Promise<void> => {
    const { id } = getValidated<{ id: string }>(res, 'params');
    const { hours } = getValidated<{ hours: number }>(res, 'query');
    res.status(200).json({ success: true, data: await this.service.history(id, hours) });
  };
}
