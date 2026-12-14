import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ServerStatusService } from './core/services/server-status.service';
import { NavbarComponent } from './shared/components/navbar/navbar.component';

@Component({
    selector: 'app-root',
    imports: [RouterOutlet, NavbarComponent],
    templateUrl: './app.component.html',
    styleUrl: './app.component.scss'
})
export class AppComponent {
  readonly wakingUp = inject(ServerStatusService).wakingUp;
}
