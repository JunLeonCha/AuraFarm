import { RenderMode, ServerRoute } from '@angular/ssr';

export const serverRoutes: ServerRoute[] = [
  { path: '', renderMode: RenderMode.Server },
  { path: 'catalogue', renderMode: RenderMode.Server },
  { path: 'bijoux/:slug', renderMode: RenderMode.Server },
  { path: '**', renderMode: RenderMode.Client },
];
