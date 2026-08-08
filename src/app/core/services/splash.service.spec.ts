import { TestBed } from '@angular/core/testing';

import { SplashService } from './splash.service';
import { ThemeService } from './theme.service';

describe('SplashService', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('should always navigate to the theme selection page after splash', () => {
    const themeService = TestBed.inject(ThemeService);
    const splashService = TestBed.inject(SplashService);

    themeService.setTheme('vert');

    expect(splashService.getNextRoute()).toBe('/choix-theme');
  });
});
