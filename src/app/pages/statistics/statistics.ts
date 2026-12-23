import { Component } from '@angular/core';
import { TemperatureChart } from '../../components/temperature-chart/temperature-chart';
import { WeatherHighlights } from '../../components/weather-highlights/weather-highlights';
@Component({
  selector: 'app-statistics-page',
  imports: [TemperatureChart, WeatherHighlights],
  template: '<h1>Weather Statistics</h1><app-temperature-chart/><app-weather-highlights/>',
  styles: ':host{display:grid;gap:24px;width:100%;min-width:0}h1{font-size:28px;letter-spacing:-.6px}',
})
export class StatisticsPage {}
