# Closet

Standalone English-language virtual wardrobe and outfit recommender prototype.

The Home tab introduces the app's vision: find outfit inspiration for the "nothing to wear" moments without trying on every piece. Its motto is "Be your own stylist."

## Run

Run `bash start.sh` with Python 3.12. The script installs the local CPU dependencies into `.deps/` on first run, then starts the app at `http://localhost:8000`. The cutout model downloads on the first garment upload.

Add any number of tops, trousers, and shoes, then press **Start** to generate outfits. At least one top and one pair of trousers are needed; shoes are optional. Open your profile to save your name, favorite occasion, and an optional profile photo. Profile details, wardrobe items, and your full-body photo are stored in the browser's IndexedDB and are not sent to a third-party service. They remain available in the same browser profile and app origin until you remove them or clear site data.

Garment colors are estimated automatically from the cutout pixels. The wardrobe displays the detected color; patterned or multicolor items may be classified by their dominant shade.

Choose an occasion in Outfit ideas to rank combinations by each item's selected style, color, and color harmony. Update an item's style in the wardrobe to tailor recommendations.

Transparent margins are trimmed from garment cutouts to make positioning them over the full-body photo easier. You can drag and resize each cutout, but the mockup does not warp clothes to body shape or replace the clothes already in the photo like a dedicated virtual try-on model. For the best background removal, upload a photo of one garment by itself, laid flat or on a hanger.