import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CityDrag } from '../../services/city-drag';
import { Location } from '../../services/location';
import { SavedCities } from '../../services/saved-cities';
import { Weather } from '../../services/weather';
import { SaveCityFolder } from './save-city-folder';

describe('SaveCityFolder', () => {
  let fixture: ComponentFixture<SaveCityFolder>;
  const added: string[] = [];

  beforeEach(async () => {
    added.length = 0;
    const mockCities = {
      cities: signal([{ location: { name: 'Kanpur', latitude: 26.44, longitude: 80.33 }, favorite: true }]),
      contains: (loc: { name: string }) => loc.name === 'Kanpur' || added.includes(loc.name),
      add: (loc: { name: string }) => added.push(loc.name),
    };
    const mockLocation = {
      selectedLocation: signal({ name: 'Tokyo', country: 'Japan', latitude: 35.67, longitude: 139.65 }),
    };
    const mockWeather = {
      animations: signal(false),
      reducedMotion: signal(false),
    };

    await TestBed.configureTestingModule({
      imports: [SaveCityFolder],
      providers: [
        CityDrag,
        { provide: SavedCities, useValue: mockCities },
        { provide: Location, useValue: mockLocation },
        { provide: Weather, useValue: mockWeather },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SaveCityFolder);
    fixture.detectChanges();
  });

  it('saves current city on keyboard Enter activation', () => {
    const zone = fixture.nativeElement.querySelector('.folder-zone') as HTMLElement;
    expect(zone).toBeTruthy();
    zone.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    fixture.detectChanges();
    expect(added).toEqual(['Tokyo']);
  });

  it('accepts external dragged city dropped onto the folder', () => {
    const drag = TestBed.inject(CityDrag);
    drag.start({ name: 'Paris', country: 'France', latitude: 48.85, longitude: 2.35 });
    fixture.detectChanges();

    const zone = fixture.nativeElement.querySelector('.folder-zone') as HTMLElement;
    zone.dispatchEvent(new Event('drop', { bubbles: true, cancelable: true }));
    fixture.detectChanges();

    expect(added).toEqual(['Paris']);
    expect(drag.draggingCity()).toBeNull();
  });
});
