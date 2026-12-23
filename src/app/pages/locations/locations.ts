import { Component } from '@angular/core';
import { OtherCities } from '../../components/other-cities/other-cities';
@Component({
  selector: 'app-locations-page',
  imports: [OtherCities],
  template:
    '<h1>Saved Locations</h1><p>Search for a city above to add it to your saved locations.</p><app-other-cities/>',
  styles:
    ':host{display:grid;gap:18px;max-width:700px;width:100%;min-width:0}h1{font-size:28px}p{font-size:13px;color:var(--text-secondary)}',
})
export class LocationsPage {}
