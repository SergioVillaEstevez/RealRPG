import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';

// iOS ignores the viewport limits: without this, tapping fast or pinching zooms the page.
for (const type of ['gesturestart', 'dblclick'])
  document.addEventListener(type, (e) => e.preventDefault(), { passive: false });

bootstrapApplication(App, appConfig).catch((err) => console.error(err));
