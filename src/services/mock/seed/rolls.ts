/**
 * The Shared Rolls for past events: what each placeholder photo shows, and
 * where the faces are. `npm run placeholders` draws the photos from this, and
 * the seed tags the people who were there to the same faces, so a blurred face
 * always sits on a face.
 */

export type Scene = 'pub' | 'park' | 'table' | 'room' | 'terrace' | 'court' | 'cafe' | 'street'

/** [x, y, radius]: the centre of a face and its size, as percentages of the photo's width. */
export type Figure = [x: number, y: number, radius: number]

export interface ShotSpec {
  scene: Scene
  figures: Figure[]
  alt: string
}

/** Every roll photo is square, so tag positions never move when it is cropped. */
export const ROLL_PHOTO_SIZE = 1000

export const ROLL_SHOTS: Record<string, ShotSpec[]> = {
  // Quiz night at the brewery
  'ev-past-01': [
    { scene: 'pub', figures: [[28, 44, 8], [52, 40, 7.5], [76, 46, 8]], alt: 'Three people leaning over an answer sheet at a pub table, under warm bulbs.' },
    { scene: 'pub', figures: [[38, 42, 10], [64, 45, 9.5]], alt: 'Two teammates laughing at a wrong answer, glasses of lime soda in front of them.' },
    { scene: 'pub', figures: [[22, 50, 6.5], [40, 47, 6.5], [60, 49, 6.5], [79, 46, 6.5]], alt: 'The whole team raising their pencils after the final round.' },
    { scene: 'pub', figures: [[50, 42, 11]], alt: 'One person holding up the winning answer sheet.' },
    { scene: 'pub', figures: [], alt: 'A table of empty glasses, answer sheets and a small trophy made of bottle caps.' },
  ],
  // Lalbagh morning walk
  'ev-past-02': [
    { scene: 'park', figures: [[30, 50, 7], [50, 48, 7], [70, 51, 7]], alt: 'Three people walking side by side on a tree-lined path in Lalbagh.' },
    { scene: 'park', figures: [[42, 46, 9.5], [62, 48, 9]], alt: 'Two people stopped by the glass house, pointing at something out of frame.' },
    { scene: 'park', figures: [[24, 52, 6], [41, 50, 6], [58, 52, 6], [75, 50, 6]], alt: 'The group on the rock at Lalbagh with the city behind them.' },
    { scene: 'park', figures: [], alt: 'Morning light through a giant rain tree, with the path below.' },
    { scene: 'park', figures: [[55, 45, 10.5]], alt: 'Someone holding a paper cup of filter coffee from the stall at the gate.' },
  ],
  // Supper club: Chettinad
  'ev-past-03': [
    { scene: 'table', figures: [[20, 40, 7], [40, 37, 7], [60, 38, 7], [80, 41, 7]], alt: 'A long candlelit table, everyone turned towards the person telling a story.' },
    { scene: 'table', figures: [[35, 38, 9.5], [64, 40, 9.5]], alt: 'Two guests passing a brass bowl of chicken chettinad across the table.' },
    { scene: 'table', figures: [], alt: 'Banana leaves with rice, kozhambu and a small pile of appalam, by candlelight.' },
    { scene: 'table', figures: [[50, 38, 11]], alt: 'A guest mid-laugh, holding a steel tumbler of rasam.' },
    { scene: 'table', figures: [[28, 40, 8], [52, 38, 8], [74, 40, 8]], alt: 'Three people at the end of the table sharing one dessert.' },
  ],
  // Carrom and chai
  'ev-past-04': [
    { scene: 'room', figures: [[26, 36, 8], [74, 36, 8]], alt: 'Two players leaning over a carrom board, one lining up a shot.' },
    { scene: 'room', figures: [[50, 34, 10]], alt: 'Someone celebrating pocketing the queen.' },
    { scene: 'room', figures: [], alt: 'A carrom board mid-game, with chai in glasses on the edge.' },
    { scene: 'room', figures: [[22, 38, 6.5], [42, 36, 6.5], [62, 37, 6.5], [80, 39, 6.5]], alt: 'Four people around the board, all watching the striker.' },
  ],
  // Terrace film night
  'ev-past-05': [
    { scene: 'terrace', figures: [[24, 56, 7], [44, 54, 7], [64, 56, 7]], alt: 'People on floor cushions, faces lit by the projector.' },
    { scene: 'terrace', figures: [[40, 48, 9.5], [62, 50, 9.5]], alt: 'Two friends sharing a blanket and a bowl of masala popcorn.' },
    { scene: 'terrace', figures: [], alt: 'A bedsheet screen on the terrace wall, with fairy lights above.' },
    { scene: 'terrace', figures: [[50, 46, 11]], alt: 'The host introducing the film, holding the remote.' },
  ],
  // Badminton doubles social
  'ev-past-06': [
    { scene: 'court', figures: [[30, 40, 7.5], [68, 42, 7.5]], alt: 'A doubles pair waiting for a serve at the net.' },
    { scene: 'court', figures: [[22, 44, 6.5], [42, 42, 6.5], [60, 43, 6.5], [78, 44, 6.5]], alt: 'Both teams lined up after the match, rackets raised.' },
    { scene: 'court', figures: [], alt: 'A shuttlecock resting on the line of a wooden court.' },
  ],
  // Street food walk, VV Puram
  'ev-past-07': [
    { scene: 'street', figures: [[30, 44, 8.5], [56, 42, 8.5]], alt: 'Two people sharing a plate of holige at a stall on VV Puram food street.' },
    { scene: 'street', figures: [[22, 48, 6.5], [40, 46, 6.5], [58, 48, 6.5], [76, 47, 6.5]], alt: 'The group under the stall lights, each holding something different.' },
    { scene: 'street', figures: [], alt: 'A griddle of benne dosas and a hand-painted menu board.' },
    { scene: 'street', figures: [[50, 42, 10.5]], alt: 'Someone braving the gobi manchurian with the extra chilli.' },
  ],
  // Board games marathon
  'ev-past-08': [
    { scene: 'room', figures: [[28, 36, 8], [52, 34, 8], [76, 36, 8]], alt: 'Three players frowning at a half-built Catan board.' },
    { scene: 'room', figures: [], alt: 'A stack of board game boxes and a bowl of chakli.' },
    { scene: 'room', figures: [[40, 36, 10], [64, 38, 9.5]], alt: 'Two people shaking hands over a very long game of Ticket to Ride.' },
    { scene: 'room', figures: [[24, 38, 7], [46, 36, 7], [68, 37, 7]], alt: 'The last table standing at midnight.' },
  ],
  // Monsoon potluck
  'ev-past-09': [
    { scene: 'terrace', figures: [[32, 50, 9], [62, 52, 9]], alt: 'Two guests under the terrace awning, rain behind them.' },
    { scene: 'terrace', figures: [], alt: 'A potluck spread of bisi bele bath, akki roti and a cake that leaned a little.' },
    { scene: 'terrace', figures: [[22, 54, 6.5], [42, 52, 6.5], [62, 54, 6.5], [80, 52, 6.5]], alt: 'Everyone squeezed under one awning when the rain came in sideways.' },
    { scene: 'terrace', figures: [[50, 46, 11]], alt: 'Someone holding up a steaming bowl, very proud of it.' },
  ],
  // Sunrise cycle to the lake
  'ev-past-10': [
    { scene: 'park', figures: [[28, 48, 7.5], [50, 46, 7.5], [72, 49, 7.5]], alt: 'Three cyclists stopped at the lake as the sun comes up.' },
    { scene: 'park', figures: [], alt: 'Mist on the lake at sunrise, with bicycles leaning on the railing.' },
    { scene: 'park', figures: [[44, 44, 10], [66, 46, 9.5]], alt: 'Two riders sharing a flask of coffee on the bund.' },
    { scene: 'park', figures: [[22, 50, 6], [38, 48, 6], [54, 50, 6], [70, 48, 6], [84, 50, 6]], alt: 'The whole ride lined up with their bikes for a photo.' },
  ],
  // Sketch and chai evening (yesterday)
  'ev-sketch-and-chai': [
    { scene: 'cafe', figures: [[32, 38, 9], [66, 40, 9]], alt: 'Two people drawing each other across a café table.' },
    { scene: 'cafe', figures: [[50, 36, 10.5]], alt: 'Someone holding up a very unflattering portrait, laughing.' },
    { scene: 'cafe', figures: [], alt: 'Sketchbooks open on the table, with glasses of chai and a plate of samosas.' },
    { scene: 'cafe', figures: [[22, 40, 7], [44, 38, 7], [66, 39, 7], [84, 41, 6.5]], alt: 'Everyone holding up their sketches at the end.' },
    { scene: 'cafe', figures: [[40, 40, 9], [62, 42, 8.5]], alt: 'Two guests comparing their drawings of the same person.' },
  ],
}
