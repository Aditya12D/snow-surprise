/**
 * Tiny bridge between React UI actions and the live Pixi scene.
 * The scene registers a handle on mount and clears it on destroy; UI calls
 * through `sceneHandle()` and safely no-ops when the scene isn't alive.
 */
export interface SceneHandle {
    /** Reset the world and start the given job (1-based id). */
    startJob(jobId: number): void;
}

let handle: SceneHandle | null = null;

export function setSceneHandle(h: SceneHandle | null): void {
    handle = h;
}

export function sceneHandle(): SceneHandle | null {
    return handle;
}
