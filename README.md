# Closet

Standalone English-language virtual wardrobe and outfit recommender prototype.

The Home tab introduces the app's vision: find outfit inspiration for the "nothing to wear" moments without trying on every piece. Its motto is "Be your own stylist."

## Run

Run `bash start.sh` with Python 3.12. The script installs the local CPU dependencies into `.deps/` on first run, then starts the app at `http://localhost:8000`. The cutout model downloads on the first garment upload.

Every wardrobe category is optional. Add any mix of tops, trousers, shoes, dresses, jewelry, bags, and jackets, then press **Start** to generate outfit ideas. Choose an occasion and season to filter the results; tag each wardrobe item with its suitable occasion and season, or mark it for any occasion/all seasons. Each outfit suggestion includes a short reason based on its occasion, season, and color harmony. Dresses are treated as alternatives to tops and trousers. Mark an outfit with the heart button to save it, then view all saved combinations on the **Favorites** page. Use the **Calendar** page to assign generated outfits to days in the week and keep your plan saved in the browser. Open your profile to save your name, favorite occasion, and an optional profile photo. Profile details, wardrobe items, favorite outfits, scheduled outfits, and photos stay in the browser's IndexedDB and are not sent to a third-party service unless you explicitly confirm an AI try-on. When you add a full-body photo, the app also attempts to remove its background on the local app server; the original is retained as a backup, and the preview uses it if processing fails.

To enable AI try-on, configure a FASHN API account with credits and set `FASHN_API_KEY` in the environment before starting the local server. Never place the key in browser code or commit it to the repository. **Generate AI try-on** asks for confirmation for each run, then sends the full-body photo, selected garment images, and intermediate generated images to FASHN. The complete outfit is applied one item at a time; the current balanced/1K setting is estimated at 2 credits per item (provider rates can change). The app does not save generated results locally; FASHN retains request metadata and makes base64 results available for up to 60 minutes. FASHN says temporary input copies are deleted after processing, with a one-day cleanup backstop, and images are not used for model training without separate opt-in. See FASHN's [Try-On Max API reference](https://docs.fashn.ai/api-reference/tryon-max) and [data retention details](https://docs.fashn.ai/api-overview/data-retention-privacy).

Garment colors are estimated automatically from the cutout pixels. The wardrobe displays the detected color; patterned or multicolor items may be classified by their dominant shade.

Choose an occasion in Outfit ideas to rank combinations by each item's selected style, color, and color harmony. Update an item's style in the wardrobe to tailor recommendations.

Transparent margins are trimmed from garment cutouts to make positioning them over the full-body photo easier. In the manual preview, you can drag and resize each cutout; it does not warp clothes to body shape. The person's photo background is also removed locally when possible, placing the cutout on a neutral preview background. Use the consent-gated **Generate AI try-on** action for FASHN to generate a body-aware result. For the best garment background removal, upload a photo of one garment by itself, laid flat or on a hanger.