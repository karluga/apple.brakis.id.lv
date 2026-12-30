import { withVersion } from "./version.js";

export const images = {
    stand1: new Image(),
    stand2: new Image(),
    stand3: new Image(),
    walk1: new Image(),
    walk2: new Image(),
    chair: new Image(),
    house_background: new Image()
};

const paths = {
    stand1: withVersion("apple_animation/stand1.png"),
    stand2: withVersion("apple_animation/stand2.png"),
    stand3: withVersion("apple_animation/stand3.png"),
    walk1: withVersion("apple_animation/walk1.png"),
    walk2: withVersion("apple_animation/walk2.png"),
    chair: withVersion("apple_animation/chair.png"),
    house_background: withVersion("apple_animation/house_background.png")
};

export function preloadImages() {
    return Promise.all(
        Object.keys(images).map(key => new Promise((resolve) => {
            images[key].onload = () => resolve();
            images[key].onerror = () => {
                console.warn(`Failed to load image: ${paths[key]}`);
                resolve(); // Resolve anyway so game starts even if asset fails
            };
            images[key].src = paths[key];
        }))
    );
}
