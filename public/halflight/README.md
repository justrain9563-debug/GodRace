# Halflight

An original fighting-and-growing game for one or two players on a couch. Third person, ten minutes, then a last stand.
The flow (train, level up, change form, learn moves, meet for a final fight) is inspired by arena maps for Warcraft 3. The fighters, forms, moves, world and story are our own.

- `data.js`: fighters, forms, moves, wardens, shrines, level pace. Most tuning happens here.
- `world.js`: the island, sky and effects. `body.js`: the characters: `LOOK` says how each one is put together, form by form.
- `lands.js`: camps and landmarks. `forms.js`, `hall.js`: the ten forms, the Hall of Forms and every cutscene. `spells.js`: the spell menu. `power.js`: beams, blasts and ultimates. `foes.js`: creatures, hunts, rifts and villains. `anim.js`: how bodies move.
- `game.js`: the rules, without any drawing. `main.js`: controls, cameras, screen. `menus.js`: menus and everything over the fight. `title.js`: the opening picture, Light and Dark fighting over the rift.
- Add `?test=1` to the address to load the game without its own clock (tests call `step(1/60)`).

## Credits
- Characters: Universal Base Characters and Modular Character Outfits - Fantasy by Quaternius, CC0. Fitted clothes, capes, armour, extra hair, stances and kicks are made in code on top of them.
- Animations (`models/clips.json`): converted from Universal Animation Library 1 and 2 by Quaternius, CC0.
- Scenery: Stylized Nature, Medieval Village and Fantasy Props MegaKits by Quaternius, CC0. Creatures: Quaternius, via poly.pizza, CC0. Ground: ambientCG, CC0. Effect sprites: Kenney Particle Pack, CC0.
- Spell icons: Painterly Spell Icons by J. W. Bjerk (eleazzaar), www.jwbjerk.com/art, find this and other open art at http://opengameart.org, CC BY 3.0.
- Menu frames, buttons and slots: RPG GUI construction kit v1.0 by Lamoot, https://opengameart.org/content/rpg-gui-construction-kit-v10, CC BY 3.0.
- Item icons: Fantasy Icon Pack by Ravenmore, https://opengameart.org/content/fantasy-icon-pack-by-ravenmore-0, CC BY 3.0. Some were cropped; a few item pictures were made in the game itself.
- Music: borrowed from `../race/music`, see `CREDITS.md` there.
- three.js r128, MIT.