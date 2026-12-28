# Garden sounds

The bee, leaf rustle and landing effects are synthesized locally in `assets/js/garden-effects.js` when first heard.
The bird calls use the recordings below, with stereo position taken from a nearby perch when available.

All of the recordings are CC0 or in the public domain, checked on the pages below on 25 December 2026.
Each was trimmed, filtered, evened out and saved as a mono MP3, which every current browser can decode.

| File | What | Recorded by | Licence | Source |
| --- | --- | --- | --- | --- |
| `rain.mp3` | Rain, a 12 s loop (`2.ogg`) | Ylmir | CC0 | [Rain (loopable)](https://opengameart.org/content/rain-loopable) |
| `glass.mp3` | Rain on a window, a 9.6 s loop | alxl | CC0, chosen from the licences offered | [Rain on Window Loop](https://opengameart.org/content/rain-on-window-loop) |
| `wind.mp3` | Wind at Gem Lake, a 14 s loop | National Park Service | Public domain | [Ambient soundscapes](https://www.nps.gov/romo/learn/photosmultimedia/sounds-ambient-soundscapes.htm) |
| `thunder.mp3` | Three claps, the last far away (Sunrise Site, 7 June 2016) | National Park Service | Public domain | [Ambient soundscapes](https://www.nps.gov/romo/learn/photosmultimedia/sounds-ambient-soundscapes.htm) |
| `birds.mp3` | Two songs each of an American robin, a song sparrow and a house wren | National Park Service | Public domain | [Robin](https://www.nps.gov/romo/learn/photosmultimedia/sounds-americanrobin.htm), [sparrow](https://www.nps.gov/romo/learn/photosmultimedia/sounds-songsparrow.htm), [wren](https://www.nps.gov/romo/learn/photosmultimedia/sounds-housewren.htm) |
| `crickets.mp3` | Crickets, a 9.22 s loop | Wolfgang_ (page also names Ted Kerr) | CC0 | [Crickets Ambient Noise](https://opengameart.org/content/crickets-ambient-noise-loopable) |
| `cicadas.mp3` | Distant cicadas in Korea, a 10 s loop | 金旻秀 (kim.min.su) | CC0 | [HyalessaFuscata KR](https://commons.wikimedia.org/wiki/File:HyalessaFuscata_KR.flac) |
| `minmin.mp3` | Three calls of a min-min cicada (*Hyalessa fuscata*) | 金旻秀 (kim.min.su) | CC0 | [HyalessaFuscata KR](https://commons.wikimedia.org/wiki/File:HyalessaFuscata_KR.flac) |
| `steps.mp3` | Four footsteps on stone | Fantozzi, submitted by qubodup | CC0 | [Fantozzi's Footsteps](https://opengameart.org/content/fantozzis-footsteps-grasssand-stone) |
| `pluck.mp3` | Three plucks, cut from the grass and stone steps | Fantozzi, submitted by qubodup | CC0 | [Fantozzi's Footsteps](https://opengameart.org/content/fantozzis-footsteps-grasssand-stone) |

The National Park Service says its [sound library](https://www.nps.gov/romo/learn/photosmultimedia/soundlibrary.htm)
is "public domain and may be downloaded and used without limitation", and asks for credit where appropriate.

A loop has 0.2 s of its other end before and after it, so it joins up whatever silence a browser leaves at the
start of an MP3. `assets/js/sound.js` holds the length of each loop and the place of each clip.
