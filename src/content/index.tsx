import React from 'react';
import { createRoot } from 'react-dom/client';
import { Treadmill } from './Treadmill';

// Mount into a detached root so React doesn't conflict with the host page's
// React instance (if any). The actual DOM work happens inside the Shadow DOM.
const mount = document.createElement('div');
mount.id    = 'treadmill-typer-root';
document.body.appendChild(mount);

createRoot(mount).render(
  <React.StrictMode>
    <Treadmill />
  </React.StrictMode>
);
