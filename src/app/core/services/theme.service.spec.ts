import { TestBed } from '@angular/core/testing';

import { ThemeService } from './theme.service';

describe('ThemeService', () => {
  beforeEach(() => {
    localStorage.clear();

    TestBed.configureTestingModule({});
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('should save and reload the selected theme', () => {
    const service = TestBed.inject(ThemeService);

    service.setTheme('vert');
    service.loadSavedTheme();

    expect(localStorage.getItem('recrutement-ia-theme'))
      .toBe('vert');
    expect(service.getCurrentTheme().id).toBe('vert');
    expect(service.hasSelectedTheme()).toBe(true);
  });

  it('should reset to the default theme', () => {
    const service = TestBed.inject(ThemeService);

    service.setTheme('sombre-violet');
    service.resetTheme();

    expect(localStorage.getItem('recrutement-ia-theme'))
      .toBe('indigo-violet');
    expect(service.getCurrentTheme().id).toBe('indigo-violet');
  });
});
