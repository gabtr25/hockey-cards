/**
 * 2026-27 Upper Deck Tim Hortons Hockey (sortie le 28 septembre 2026).
 *
 * Sources, comparées carte par carte (nombres, cotes, chaque paire numéro → joueur) :
 * - Checklist Insider : https://www.checklistinsider.com/2026-27-upper-deck-tim-hortons-hockey
 * - Checklist Center : https://www.checklistcenter.com/2026-27-upper-deck-tim-hortons-hockey-card-checklist/
 * Même nombre de cartes et mêmes cotes partout. Quand elles divergent, on garde la valeur de
 * Checklist Insider (la plus détaillée : numéros des cartes autographiées et des chandails) et la carte
 * porte « À vérifier » dans ses détails, jusqu'à confirmation (correctif 4 : seule J-AS reste à vérifier). Coquilles évidentes corrigées, la graphie
 * publiée gardée comme autre orthographe.
 * Les cartes-prix (rencontre avec Sidney Crosby, voyages, cartes-cadeaux, café, beignes) ne sont pas des
 * cartes de collection : exclues. 278 cartes.
 */
import { buildPreset, type CardRow } from './build'

const ANA = 'Anaheim Ducks'
const BOS = 'Boston Bruins'
const BUF = 'Buffalo Sabres'
const CAR = 'Carolina Hurricanes'
const CBJ = 'Columbus Blue Jackets'
const CGY = 'Calgary Flames'
const CHI = 'Chicago Blackhawks'
const COL = 'Colorado Avalanche'
const DAL = 'Dallas Stars'
const DET = 'Detroit Red Wings'
const EDM = 'Edmonton Oilers'
const FLA = 'Florida Panthers'
const LAK = 'Los Angeles Kings'
const MIN = 'Minnesota Wild'
const MTL = 'Montreal Canadiens'
const NJD = 'New Jersey Devils'
const NSH = 'Nashville Predators'
const NYI = 'New York Islanders'
const NYR = 'New York Rangers'
const OTT = 'Ottawa Senators'
const PHI = 'Philadelphia Flyers'
const PIT = 'Pittsburgh Penguins'
const SEA = 'Seattle Kraken'
const SJS = 'San Jose Sharks'
const STL = 'St. Louis Blues'
const TBL = 'Tampa Bay Lightning'
const TOR = 'Toronto Maple Leafs'
const UTA = 'Utah Mammoth'
const VAN = 'Vancouver Canucks'
const VGK = 'Vegas Golden Knights'
const WPG = 'Winnipeg Jets'
const WSH = 'Washington Capitals'

const base: CardRow[] = [
  ['1', 'Tim Horton', TOR],
  ['2', 'Evan Bouchard', EDM],
  ['3', 'Leo Carlsson', ANA],
  ['4', 'Miro Heiskanen', DAL],
  ['5', 'Andrei Vasilevskiy', TBL],
  ['6', 'Brock Boeser', VAN],
  // Checklist Center : « Brady Tkahcuk » (coquille).
  ['7', 'Brady Tkachuk', OTT, undefined, ['Brady Tkahcuk']],
  ['8', 'Jordan Kyrou', STL],
  ['9', 'Jack Eichel', VGK],
  ['10', 'Zach Werenski', CBJ],
  ['11', 'Travis Konecny', PHI],
  ['12', 'Matt Boldy', MIN],
  // Checklist Center : Cole Caufield (déjà au #118). Sam Reinhart confirmé (correctif 4).
  ['13', 'Sam Reinhart', FLA],
  ['14', 'Nick Suzuki', MTL],
  ['15', 'Jeremy Swayman', BOS],
  ['16', 'Aleksander Barkov', FLA],
  ['17', 'Dylan Strome', WSH],
  ['18', 'Tim Stutzle', OTT],
  ['19', 'Matthew Tkachuk', FLA],
  ['20', 'Sebastian Aho', CAR],
  ['21', 'Aliaksei Protas', WSH, undefined, ['Aleksei Protas']],
  ['22', 'Drew Doughty', LAK],
  ['23', 'Adam Fox', NYR],
  ['24', 'Seth Jarvis', CAR],
  ['25', 'Kevin Fiala', LAK],
  ['26', 'Rasmus Dahlin', BUF],
  ['27', 'Shea Theodore', VGK],
  ['28', 'Jake Oettinger', DAL],
  ['29', 'Nathan MacKinnon', COL],
  ['30', 'Ilya Sorokin', NYI],
  ['31', 'Igor Shesterkin', NYR],
  ['32', 'Dustin Wolf', CGY],
  ['33', 'Ivan Demidov', MTL],
  ['34', 'Auston Matthews', TOR],
  ['35', 'Linus Ullmark', OTT],
  ['36', 'Alex Tuch', BUF],
  ['37', 'Connor Hellebuyck', WPG],
  ['38', 'Jesper Bratt', NJD],
  ['39', 'Matvei Michkov', PHI],
  ['40', 'Elias Pettersson', VAN],
  ['41', 'Lucas Raymond', DET],
  ['42', 'J.T. Miller', NYR],
  ['43', 'Quinn Hughes', MIN],
  ['44', 'Josh Morrissey', WPG],
  ['45', 'Dylan Cozens', OTT],
  ['46', 'Tyler Bertuzzi', CHI],
  ['47', 'Darcy Kuemper', LAK],
  ['48', 'Lane Hutson', MTL],
  ['49', 'Patrick Kane', DET],
  ['50', 'Jordan Binnington', STL],
  ['51', 'William Eklund', SJS],
  ['52', 'Juraj Slafkovsky', MTL],
  ['53', 'Wyatt Johnston', DAL],
  ['54', 'Matty Beniers', SEA],
  ['55', 'Mark Scheifele', WPG],
  ['56', 'Brayden Point', TBL],
  ['57', 'Nico Hischier', NJD],
  ['58', 'Kris Letang', PIT],
  ['59', 'Roman Josi', NSH],
  ['60', 'Moritz Seider', DET],
  ['61', 'Mark Stone', VGK],
  ['62', 'Martin Necas', COL],
  ['63', 'Brad Marchand', FLA],
  ['64', 'Owen Power', BUF],
  ['65', 'Evgeni Malkin', PIT],
  ['66', 'Logan Cooley', UTA],
  ['67', 'Sean Monahan', CBJ],
  ['68', 'Jack Hughes', NJD],
  ['69', 'Nikolaj Ehlers', CAR],
  ['70', 'Mathew Barzal', NYI],
  ['71', 'Macklin Celebrini', SJS],
  ['72', 'Tage Thompson', BUF],
  ['73', 'Charlie McAvoy', BOS],
  ['74', 'Jaccob Slavin', CAR],
  // Checklist Insider imprime « NHL Hobby » (pas un joueur). Tom Wilson confirmé (correctif 4).
  ['75', 'Tom Wilson', WSH],
  ['76', 'Troy Terry', ANA],
  ['77', 'Victor Hedman', TBL],
  ['78', 'Trevor Zegras', PHI],
  ['79', 'Kirill Kaprizov', MIN],
  ['80', 'Sam Bennett', FLA],
  ['81', 'Kyle Connor', WPG],
  ['82', 'Frank Nazar', CHI],
  ['83', 'Morgan Rielly', TOR],
  ['84', 'Matthew Schaefer', NYI],
  ['85', 'Will Smith', SJS],
  ['86', 'Nikita Kucherov', TBL],
  ['87', 'Sidney Crosby', PIT],
  ['88', 'David Pastrnak', BOS],
  ['89', 'Brandon Hagel', TBL],
  ['90', 'Yegor Sharangovich', CGY],
  ['91', 'Steven Stamkos', NSH],
  ['92', 'Gabriel Landeskog', COL],
  ['93', 'Mitch Marner', VGK],
  ['94', 'Brandon Montour', SEA],
  ['95', 'Dylan Guenther', UTA],
  ['96', 'Mikko Rantanen', DAL],
  ['97', 'Connor McDavid', EDM],
  ['98', 'Connor Bedard', CHI],
  ['99', 'Clayton Keller', UTA],
  ['100', 'Leon Draisaitl', EDM],
  ['101', 'Cale Makar', COL],
  ['102', 'Robert Thomas', STL],
  ['103', 'Zach Hyman', EDM],
  ['104', 'Nazem Kadri', COL],
  ['105', 'Bo Horvat', NYI],
  ['106', 'Adam Fantilli', CBJ],
  ['107', 'Jared McCann', SEA],
  ['108', 'Brock Faber', MIN],
  ['109', 'Brayden Schenn', NYI],
  ['110', 'Mason McTavish', ANA],
  ['111', 'William Nylander', TOR],
  ['112', 'JJ Peterka', UTA, undefined, ['J.J. Peterka']],
  ['113', 'Thatcher Demko', VAN],
  ['114', 'Alex DeBrincat', DET],
  ['115', 'Filip Forsberg', NSH],
  ['116', 'Logan Thompson', WSH],
  ['117', 'Quinton Byfield', LAK],
  ['118', 'Cole Caufield', MTL],
  ['119', 'Dylan Larkin', DET],
  ['120', 'John Tavares', TOR],
]

export const TIM_HORTONS_2026_27 = buildPreset({
  id: 'th-2026-27',
  name: 'Tim Hortons 2026-27',
  year: '2026-27',
  brand: 'Tim Hortons / Upper Deck',
  notes: 'Sorti le 28 septembre 2026. 3 cartes par paquet (2 de base, 1 insertion).',
  // Set principal : proposé par défaut au premier lancement (« Ajouter mes cartes »).
  featured: true,
  sections: [
    { slug: 'base', name: 'Base', kind: 'base', cards: base },
    {
      slug: 'sc',
      name: 'Sensational Cellys',
      kind: 'insert',
      odds: '1:3',
      cards: [
        ['SC-1', 'Lukas Dostal', ANA],
        ['SC-2', 'Erik Karlsson', PIT],
        ['SC-3', 'Matthew Knies', TOR],
        ['SC-4', 'Matt Coronato', CGY],
        ['SC-5', 'Logan Cooley', UTA],
        ['SC-6', 'Matvei Michkov', PHI],
        ['SC-7', 'Noah Dobson', MTL],
        ['SC-8', 'Adam Fox', NYR],
        ['SC-9', 'Jordan Binnington', STL],
        // Checklist Center : « Gabe Villardi » (coquille).
        ['SC-10', 'Gabe Vilardi', WPG, undefined, ['Gabe Villardi']],
        ['SC-11', 'Jeremy Swayman', BOS],
        ['SC-12', 'Ilya Sorokin', NYI],
        ['SC-13', 'Lucas Raymond', DET],
        ['SC-14', 'Jake DeBrusk', VAN],
        ['SC-15', 'Carter Verhaeghe', FLA],
        ['SC-16', 'Drake Batherson', OTT],
        ['SC-17', 'Jesper Bratt', NJD],
        ['SC-18', 'Ryan Nugent-Hopkins', EDM],
      ],
    },
    {
      slug: 'fl',
      name: 'First Liners',
      kind: 'insert',
      odds: '1:4',
      cards: [
        ['FL-1', 'Shea Theodore', VGK],
        ['FL-2', 'Leo Carlsson', ANA],
        ['FL-3', 'Mark Scheifele', WPG],
        ['FL-4', 'Travis Konecny', PHI],
        ['FL-5', 'Brayden Point', TBL],
        ['FL-6', 'Evan Bouchard', EDM],
        ['FL-7', 'Mathew Barzal', NYI],
        ['FL-8', 'Brady Tkachuk', OTT],
        ['FL-9', 'Robert Thomas', STL],
        ['FL-10', 'David Pastrnak', BOS],
        ['FL-11', 'Drew Doughty', LAK],
        // Checklist Center : Nashville Predators. Carolina confirmé (correctif 4).
        ['FL-12', 'Seth Jarvis', CAR],
        ['FL-13', 'Dylan Strome', WSH],
        ['FL-14', 'Josh Morrissey', WPG],
        ['FL-15', 'Jack Eichel', VGK],
        ['FL-16', 'Nick Suzuki', MTL],
        ['FL-17', 'Sidney Crosby', PIT],
        ['FL-18', 'Nathan MacKinnon', COL],
      ],
    },
    {
      slug: 'pp',
      name: 'Platinum Profiles',
      kind: 'insert',
      odds: '1:7',
      cards: [
        ['PP-1', 'Thatcher Demko', VAN],
        ['PP-2', 'Jordan Kyrou', STL],
        ['PP-3', 'Brad Marchand', FLA],
        ['PP-4', 'Juraj Slafkovsky', MTL],
        ['PP-5', 'Dylan Larkin', DET],
        ['PP-6', 'Quinton Byfield', LAK],
        ['PP-7', 'Matt Coronato', CGY],
        ['PP-8', 'Rasmus Dahlin', BUF],
        ['PP-9', 'Kirill Marchenko', CBJ],
        ['PP-10', 'Anthony Stolarz', TOR],
        ['PP-11', 'Matthew Schaefer', NYI],
        ['PP-12', 'Miro Heiskanen', DAL],
        ['PP-13', 'Igor Shesterkin', NYR],
        ['PP-14', 'Kyle Connor', WPG],
        ['PP-15', 'Linus Ullmark', OTT],
        ['PP-16', 'Gabriel Landeskog', COL],
        ['PP-17', 'Zach Hyman', EDM],
        ['PP-18', 'Sebastian Aho', CAR],
      ],
    },
    {
      slug: 'ai',
      name: 'Above the Ice',
      kind: 'insert',
      odds: '1:8',
      cards: [
        ['AI-1', 'Dustin Wolf', CGY],
        ['AI-2', 'Leon Draisaitl', EDM],
        ['AI-3', 'Lane Hutson', MTL],
        ['AI-4', 'Brady Tkachuk', OTT],
        ['AI-5', 'William Nylander', TOR],
        ['AI-6', 'Quinn Hughes', MIN],
        ['AI-7', 'Connor Hellebuyck', WPG],
        ['AI-8', 'Matt Boldy', MIN],
        ['AI-9', 'Mathew Barzal', NYI],
        ['AI-10', 'Macklin Celebrini', SJS],
        ['AI-11', 'Zach Werenski', CBJ],
        ['AI-12', 'Mitch Marner', VGK],
        ['AI-13', 'Tage Thompson', BUF],
        ['AI-14', 'Matthew Tkachuk', FLA],
        ['AI-15', 'Victor Hedman', TBL],
        ['AI-16', 'Aleksander Barkov', FLA],
        ['AI-17', 'Igor Shesterkin', NYR],
        ['AI-18', 'Filip Forsberg', NSH],
      ],
    },
    {
      slug: 'aa',
      name: 'Attack Angle',
      kind: 'insert',
      odds: '1:12',
      cards: [
        ['AA-1', 'Tim Stutzle', OTT],
        ['AA-2', 'David Pastrnak', BOS],
        ['AA-3', 'Jonathan Huberdeau', CGY],
        ['AA-4', 'Kirill Kaprizov', MIN],
        ['AA-5', 'Steven Stamkos', NSH],
        ['AA-6', 'Mark Scheifele', WPG],
        ['AA-7', 'Cole Caufield', MTL],
        ['AA-8', 'Jack Eichel', VGK],
        ['AA-9', 'Mikko Rantanen', DAL],
        ['AA-10', 'Jack Hughes', NJD],
        ['AA-11', 'Auston Matthews', TOR],
        ['AA-12', 'Nikita Kucherov', TBL],
        ['AA-13', 'Connor McDavid', EDM],
        ['AA-14', 'Elias Pettersson', VAN],
        ['AA-15', 'Matthew Tkachuk', FLA],
        ['AA-16', 'J.T. Miller', NYR],
        ['AA-17', 'Sidney Crosby', PIT],
        ['AA-18', 'Connor Bedard', CHI],
      ],
    },
    {
      slug: 'sk',
      name: 'Sidekicks',
      kind: 'insert',
      odds: '1:24',
      cards: [
        ['SK-1', 'Nathan MacKinnon / Cale Makar', COL],
        ['SK-2', 'Brad Marchand / Sam Bennett', FLA],
        ['SK-3', 'Brady Tkachuk / Tim Stutzle', OTT],
        ['SK-4', 'Auston Matthews / William Nylander', TOR],
        ['SK-5', 'Jack Eichel / Mitch Marner', VGK],
        ['SK-6', 'Connor McDavid / Leon Draisaitl', EDM],
        ['SK-7', 'Andrei Vasilevskiy / Nikita Kucherov', TBL],
        ['SK-8', 'Connor Hellebuyck / Kyle Connor', WPG],
        ['SK-9', 'Nick Suzuki / Cole Caufield', MTL],
      ],
    },
    {
      slug: 'ng',
      name: 'Next Gen Phenoms',
      kind: 'insert',
      odds: '1:75',
      cards: [
        ['NG-1', 'Connor Bedard', CHI],
        ['NG-2', 'Macklin Celebrini', SJS],
        ['NG-3', 'Matthew Schaefer', NYI],
        ['NG-4', 'Ivan Demidov', MTL],
        ['NG-5', 'Will Smith', SJS],
        // Checklist Center : « Beckett Senecke » (coquille).
        ['NG-6', 'Beckett Sennecke', ANA, undefined, ['Beckett Senecke']],
        ['NG-7', 'Michael Misa', SJS],
        ['NG-8', 'Ben Kindel', PIT],
        ['NG-9', 'Zeev Buium', VAN],
      ],
    },
    {
      slug: 'po',
      name: 'Powerhouse Pillars',
      kind: 'insert',
      odds: '1:100',
      cards: [
        ['PO-1', 'Connor McDavid', EDM],
        ['PO-2', 'Sidney Crosby', PIT],
        ['PO-3', 'Nathan MacKinnon', COL],
        ['PO-4', 'Nikita Kucherov', TBL],
        ['PO-5', 'Cale Makar', COL],
        ['PO-6', 'Kirill Kaprizov', MIN],
      ],
    },
    {
      slug: 'mm',
      name: 'Sidney Crosby Major Milestones',
      kind: 'insert',
      odds: '1:12000',
      cards: [
        ['MM-SC', 'Sidney Crosby', PIT, '1 700 points · 956 exemplaires'],
      ],
    },
    {
      slug: 'dp',
      name: 'Premier choix au repêchage',
      kind: 'other',
      odds: '1:12000',
      cards: [
        ['DP-1', 'Gavin McKenna', TOR, 'Échange postal · 956 exemplaires'],
      ],
    },
    {
      slug: 'j',
      name: 'NHL Jersey Relics',
      kind: 'memorabilia',
      odds: '1:1800',
      cards: [
        ['J-AD', 'Alex DeBrincat', DET, 'Chandail'],
        ['J-AE', 'Aaron Ekblad', FLA, 'Chandail'],
        // Checklist Insider : Carolina Hurricanes; Checklist Center : Tampa Bay Lightning.
        ['J-AS', 'Andrei Svechnikov', CAR, 'Chandail · À vérifier'],
        ['J-BB', 'Brock Boeser', VAN, 'Chandail'],
        ['J-BT', 'Brady Tkachuk', OTT, 'Chandail'],
        ['J-CB', 'Connor Bedard', CHI, 'Chandail'],
        ['J-CC', 'Cole Caufield', MTL, 'Chandail'],
        ['J-DP', 'David Pastrnak', BOS, 'Chandail'],
        ['J-GV', 'Gabe Vilardi', WPG, 'Chandail'],
        ['J-JO', 'Jake Oettinger', DAL, 'Chandail'],
        ['J-KK', 'Kirill Kaprizov', MIN, 'Chandail'],
        ['J-LD', 'Leon Draisaitl', EDM, 'Chandail'],
        ['J-LT', 'Logan Thompson', WSH, 'Chandail'],
        ['J-RD', 'Rasmus Dahlin', BUF, 'Chandail'],
        ['J-TH', 'Tomas Hertl', VGK, 'Chandail'],
        ['J-VT', 'Vincent Trocheck', NYR, 'Chandail'],
        ['J-WN', 'William Nylander', TOR, 'Chandail'],
        ['J-YS', 'Yegor Sharangovich', CGY, 'Chandail'],
      ],
    },
    {
      slug: 's',
      name: 'NHL Signatures',
      kind: 'autograph',
      odds: '1:7200',
      cards: [
        ['S-AC', 'Anthony Cirelli', TBL, 'Autographe'],
        ['S-AL', 'Anton Lundell', FLA, 'Autographe'],
        ['S-CM', 'Connor McDavid', EDM, 'Autographe · SSP'],
        ['S-DG', 'Dylan Guenther', UTA, 'Autographe'],
        ['S-DS', 'Dylan Samberg', WPG, 'Autographe'],
        ['S-DW', 'Dustin Wolf', CGY, 'Autographe · SP'],
        ['S-FH', 'Filip Hronek', VAN, 'Autographe'],
        ['S-JD', 'Joey Daccord', SEA, 'Autographe'],
        ['S-JG', 'John Gibson', DET, 'Autographe · SP'],
        ['S-KJ', 'Kent Johnson', CBJ, 'Autographe'],
        ['S-MB', 'Matt Boldy', MIN, 'Autographe · SP'],
        ['S-MR', 'Morgan Rielly', TOR, 'Autographe · SP'],
        ['S-ND', 'Noah Dobson', MTL, 'Autographe'],
        ['S-RG', 'Ridly Greig', OTT, 'Autographe'],
        ['S-WC', 'Will Cuylle', NYR, 'Autographe'],
      ],
    },
    {
      slug: 'sj',
      name: 'NHL Signature Jersey Relics',
      kind: 'memorabilia',
      odds: '1:76470',
      cards: [
        ['SJ-CH', 'Connor Hellebuyck', WPG, 'Autographe + chandail'],
        ['SJ-EB', 'Evan Bouchard', EDM, 'Autographe + chandail'],
        ['SJ-JD', 'Jake DeBrusk', VAN, 'Autographe + chandail'],
        ['SJ-JT', 'John Tavares', TOR, 'Autographe + chandail'],
        ['SJ-MB', 'Mikael Backlund', CGY, 'Autographe + chandail'],
        ['SJ-NS', 'Nick Suzuki', MTL, 'Autographe + chandail'],
      ],
    },
    {
      slug: 'sa',
      name: 'Superstar Signatures',
      kind: 'autograph',
      odds: '1:114704',
      cards: [
        ['SA-NM', 'Nathan MacKinnon', COL, 'Autographe · 100 exemplaires · 1:114704'],
        ['SA-SC', 'Sidney Crosby', PIT, 'Autographe · 87 exemplaires · 1:131844'],
      ],
    },
    {
      slug: 'timbits',
      name: 'Timbits Autographs',
      kind: 'autograph',
      odds: '1:114704',
      cards: [
        // Numéro « 2006 » imprimé et équipe Carolina confirmés (correctif 4). Checklist Center : Nashville Predators.
        ['2006', 'Seth Jarvis', CAR, "Autographe · Photo d'enfance (Timbits) · 100 exemplaires"],
      ],
    },
  ],
})
