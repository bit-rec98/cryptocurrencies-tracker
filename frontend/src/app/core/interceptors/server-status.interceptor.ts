import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { finalize } from 'rxjs';
import { ServerStatusService } from '../services/server-status.service';

/** Reports every request to ServerStatusService, whether it succeeds, fails or is cancelled. */
export const serverStatusInterceptor: HttpInterceptorFn = (req, next) =>
  next(req).pipe(finalize(inject(ServerStatusService).trackRequest()));
