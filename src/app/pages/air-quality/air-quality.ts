import { Component } from '@angular/core';
import { AirQuality } from '../../components/air-quality/air-quality';
@Component({
  selector: 'app-air-quality-page',
  imports: [AirQuality],
  template:
    '<h1>Air Quality</h1><p>Air quality readings for your selected location, estimated from atmospheric models.</p><app-air-quality/>',
  styles:
    ':host{display:grid;gap:18px;max-width:700px;width:100%;min-width:0}h1{font-size:28px}p{font-size:13px;color:var(--text-secondary)}',
})
export class AirQualityPage {}
