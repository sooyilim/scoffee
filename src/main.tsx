import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Experience } from './Experience';

const MOUNT_ID = 'experience';

const mountPoint = document.getElementById(MOUNT_ID);

if (!mountPoint) {
    throw new Error(`The page has no #${MOUNT_ID} element to mount the walkthrough in.`);
}

// React replaces the server-rendered first frame, which shows the same still with the same crop.
createRoot(mountPoint).render(
    <StrictMode>
        <Experience />
    </StrictMode>,
);
