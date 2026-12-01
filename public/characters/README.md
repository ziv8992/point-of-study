# Persona photos

Put your own realistic photos here, at these paths (portrait 9:16, about 1080×1920 JPG):

```
public/characters/{noa|maya|itay|omer}/{face|cafe|street|kitchen|campus|bus}.jpg
```

Fallback chain used by the player for each sentence:
1. `/characters/{id}/{scene}.jpg`: the persona in that scene
2. Composite: `/scenes/{scene}.jpg` (or a remote Unsplash photo of the location) behind `/characters/{id}/face.jpg` (or a remote Unsplash portrait)
3. A colored gradient with the persona's initial, so a frame never renders broken.

Use only photos you are allowed to use (your own, consenting models, or licensed stock).
