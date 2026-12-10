/**
 * 2024-25 Upper Deck Tim Hortons Retrospective Rookies (sortie en avril 2025). Joueurs de la LNH et de la LPHF.
 *
 * Sources, comparées carte par carte : aucune divergence de numéro ni de joueur.
 * - Checklist Insider : https://www.checklistinsider.com/2024-25-upper-deck-tim-hortons-retrospective-rookies-hockey
 * - Checklist Center : https://www.checklistcenter.com/2024-25-upper-deck-tim-hortons-retrospective-rookies-hockey-card-checklist/
 * (Checklist Center imprime SS-8 deux fois : 15 cartes, comme annoncé.)
 * Base : équipes de la recrue et d'aujourd'hui quand elles diffèrent, telles que publiées.
 * Exclus : cartes-prix (café, beigne, carte-cadeau) et l'échange « chandail autographié encadré »
 * (5 joueurs, 1:430,560), un prix postal sans carte numérotée dans la liste.
 * 198 cartes.
 */
import { buildPreset } from './build'

const ANA = 'Anaheim Ducks'
const ARI = 'Arizona Coyotes'
const BOS = 'Boston Bruins'
const BOSF = 'Boston Fleet'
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
const MINF = 'Minnesota Frost'
const MNS = 'Minnesota North Stars'
const MTL = 'Montreal Canadiens'
const MTLV = 'Montreal Victoire'
const NJD = 'New Jersey Devils'
const NSH = 'Nashville Predators'
const NYI = 'New York Islanders'
const NYR = 'New York Rangers'
const NYS = 'New York Sirens'
const OTT = 'Ottawa Senators'
const OTTC = 'Ottawa Charge'
const PHI = 'Philadelphia Flyers'
const PIT = 'Pittsburgh Penguins'
const QUE = 'Quebec Nordiques'
const SEA = 'Seattle Kraken'
const SJS = 'San Jose Sharks'
const STL = 'St. Louis Blues'
const TBL = 'Tampa Bay Lightning'
const TOR = 'Toronto Maple Leafs'
const TORS = 'Toronto Sceptres'
const UTA = 'Utah Hockey Club'
const VAN = 'Vancouver Canucks'
const VGK = 'Vegas Golden Knights'
const WPG = 'Winnipeg Jets'
const WSH = 'Washington Capitals'

export const TIM_HORTONS_2024_25_RR = buildPreset({
  id: 'th-2024-25-rr',
  name: 'Tim Hortons Recrues rétrospectives 2024-25',
  year: '2024-25',
  brand: 'Tim Hortons / Upper Deck',
  notes: 'Retrospective Rookies, sortie en avril 2025. 3 cartes par paquet (2 de base, 1 insertion).',
  sections: [
    {
      slug: 'base',
      name: 'Base',
      kind: 'base',
      cards: [
        ['1', 'Tim Horton', `${TOR} / ${BUF}`],
        ['2', 'Mitch Marner', TOR],
        ['3', 'Mathew Barzal', NYI],
        ['4', 'Miro Heiskanen', DAL],
        ['5', 'Tage Thompson', `${BUF} / ${STL}`],
        ['6', 'Sam Reinhart', `${BUF} / ${FLA}`],
        ['7', 'Patrick Kane', `${DET} / ${CHI}`],
        ['8', 'Auston Matthews', TOR],
        ['9', 'Leon Draisaitl', EDM],
        ['10', 'Owen Tippett', `${PHI} / ${FLA}`],
        ['11', 'Aleksander Barkov', FLA],
        ['12', 'Vince Dunn', `${STL} / ${SEA}`],
        ['13', 'Brady Tkachuk', OTT],
        ['14', 'Vincent Trocheck', `${FLA} / ${NYR}`],
        ['15', 'Connor McDavid', EDM],
        ['16', 'Bo Horvat', `${VAN} / ${NYI}`],
        ['17', 'Jason Robertson', DAL],
        ['18', 'Cole Caufield', MTL],
        ['19', 'Igor Shesterkin', NYR],
        ['20', 'Claude Giroux', `${PHI} / ${OTT}`],
        ['21', 'Frank Vatrano', `${ANA} / ${BOS}`],
        ['22', 'Robert Thomas', STL],
        ['23', 'Jonathan Marchessault', `${CBJ} / ${NSH}`],
        ['24', 'Matthew Tkachuk', `${FLA} / ${CGY}`],
        ['25', 'Brent Burns', `${CAR} / ${MIN}`],
        ['26', 'Anze Kopitar', LAK],
        ['27', 'Artemi Panarin', `${NYR} / ${CHI}`],
        ['28', 'Sebastian Aho', CAR],
        ['29', 'Travis Konecny', PHI],
        ['30', 'Mason McTavish', ANA],
        ['31', 'Nazem Kadri', `${CGY} / ${TOR}`],
        ['32', 'Jake Guentzel', `${TBL} / ${PIT}`],
        ['33', 'Jordan Kyrou', STL],
        ['34', 'J.T. Miller', `${VAN} / ${NYR}`],
        ['35', 'Jack Eichel', `${BUF} / ${VGK}`],
        ['36', 'Tim Stutzle', OTT],
        ['37', 'Filip Forsberg', NSH],
        ['38', 'Nick Suzuki', MTL],
        ['39', 'Zach Werenski', CBJ],
        ['40', 'Marc-Andre Fleury', `${PIT} / ${MIN}`],
        ['41', 'Brayden Point', TBL],
        ['42', 'Adrian Kempe', LAK],
        ['43', 'Jamie Benn', DAL],
        ['44', 'David Pastrnak', BOS],
        ['45', 'Connor Bedard', CHI],
        ['46', 'Jeremy Swayman', BOS],
        ['47', 'Mark Stone', `${OTT} / ${VGK}`],
        ['48', 'Wyatt Johnston', DAL],
        ['49', 'Nathan MacKinnon', COL],
        ['50', 'Nikita Kucherov', TBL],
        ['51', 'Alex Tuch', `${MIN} / ${BUF}`],
        ['52', 'Mark Scheifele', WPG],
        ['53', 'William Nylander', TOR],
        ['54', 'Logan Cooley', `${ARI} / ${UTA}`],
        ['55', 'Sam Bennett', `${CGY} / ${FLA}`],
        ['56', 'Clayton Keller', `${UTA} / ${ARI}`],
        ['57', 'Zach Hyman', `${TOR} / ${EDM}`],
        ['58', 'Connor Hellebuyck', WPG],
        ['59', 'Jack Hughes', NJD],
        ['60', 'Sidney Crosby', PIT],
        ['61', 'Alex Ovechkin', WSH],
        ['62', 'Evgeni Malkin', PIT],
        ['63', 'Thatcher Demko', VAN],
        ['64', 'Evan Bouchard', EDM],
        ['65', 'Dylan Strome', `${WSH} / ${ARI}`],
        ['66', 'Boone Jenner', CBJ],
        ['67', 'Steven Stamkos', `${TBL} / ${NSH}`],
        ['68', 'John Tavares', `${TOR} / ${NYI}`],
        ['69', 'Logan Couture', SJS],
        ['70', 'Dylan Larkin', DET],
        ['71', 'Kirill Kaprizov', MIN],
        ['72', 'Cale Makar', COL],
        ['73', 'Roman Josi', NSH],
        ['74', 'William Eklund', SJS],
        ['75', 'Quinn Hughes', VAN],
        ['76', 'Sarah Nurse', TORS],
        ['77', 'Erin Ambrose', MTLV],
        ['78', 'Corinne Schroeder', NYS],
        ['79', 'Taylor Heise', MINF],
        ['80', 'Emily Clark', OTTC],
        ['81', 'Marie-Philip Poulin', MTLV],
        ['82', 'Blayre Turnbull', TORS],
        ['83', 'Emma Maltais', TORS],
        // Même orthographe que dans le set olympique 2025-26.
        ['84', 'Ann-Renée Desbiens', MTLV, undefined, ['Ann-Renee Desbiens']],
        ['85', 'Brianne Jenner', OTTC],
        ['86', 'Alina Muller', BOSF],
        ['87', 'Grace Zumwinkle', MINF],
        ['88', 'Alex Carpenter', NYS],
        ['89', 'Aerin Frankel', BOSF],
        ['90', 'Kendall Coyne Schofield', MINF],
        ['91', 'Wayne Gretzky', `${EDM} / ${NYR}`],
        ['92', 'Mario Lemieux', PIT],
        ['93', 'Steve Yzerman', DET],
        ['94', 'Joe Sakic', `${COL} / ${QUE}`],
        ['95', 'Dominik Hasek', `${OTT} / ${CHI}`],
        ['96', 'Doug Gilmour', `${STL} / ${TOR}`],
        ['97', 'Patrick Roy', `${MTL} / ${COL}`],
        ['98', 'Brad Marchand', BOS],
        ['99', 'Ray Bourque', `${BOS} / ${COL}`],
        ['100', 'Grant Fuhr', `${CGY} / ${EDM}`],
      ],
    },
    {
      slug: 'is',
      name: 'Initial Strides',
      kind: 'insert',
      odds: '1:3',
      cards: [
        ['IS-1', 'Kevin Fiala', NSH],
        ['IS-2', 'Andrei Vasilevskiy', TBL],
        ['IS-3', 'Zach Hyman', TOR],
        ['IS-4', 'Mikko Rantanen', COL],
        ['IS-5', 'Alex DeBrincat', CHI],
        ['IS-6', 'Chris Kreider', NYR],
        ['IS-7', 'Ilya Sorokin', NYI],
        ['IS-8', 'Elias Pettersson', VAN],
        ['IS-9', 'Luke Hughes', NJD],
        ['IS-10', 'Juuse Saros', NSH],
        ['IS-11', 'Troy Terry', ANA],
        ['IS-12', 'Connor Bedard', CHI],
        ['IS-13', 'William Karlsson', ANA],
        ['IS-14', 'Seth Jarvis', CAR],
        ['IS-15', 'Carter Verhaeghe', TBL],
      ],
    },
    {
      slug: 'itb',
      name: 'In the Books',
      kind: 'insert',
      odds: '1:4',
      cards: [
        ['ITB-1', 'Ryan Nugent-Hopkins', EDM],
        ['ITB-2', 'Lucas Raymond', DET],
        ['ITB-3', 'Aaron Ekblad', FLA],
        ['ITB-4', 'Brock Boeser', VAN],
        ['ITB-5', 'Trevor Zegras', ANA],
        ['ITB-6', 'Alexis Lafreniere', NYR],
        ['ITB-7', 'Timo Meier', SJS],
        ['ITB-8', 'Kyle Connor', WPG],
        ['ITB-9', 'Drake Batherson', OTT],
        ['ITB-10', 'Juraj Slafkovsky', MTL],
        ['ITB-11', 'Blake Coleman', NJD],
        ['ITB-12', 'Roope Hintz', DAL],
        // Checklist Center : « North Stars ».
        ['ITB-13', 'Mike Modano', MNS],
        ['ITB-14', 'Sarah Nurse', TORS],
        ['ITB-15', 'Brianne Jenner', OTTC],
      ],
    },
    {
      slug: 'cp',
      name: 'Celebrated Prodigies',
      kind: 'insert',
      odds: '1:6',
      cards: [
        ['CP-1', 'Steven Stamkos', TBL],
        ['CP-2', 'Blake Wheeler', BOS],
        ['CP-3', 'Drew Doughty', LAK],
        ['CP-4', 'Luke Schenn', TOR],
        ['CP-5', 'Connor Bedard', CHI],
        ['CP-6', 'Nicklas Backstrom', WSH],
        ['CP-7', 'Evgeni Malkin', PIT],
        ['CP-8', 'Quinn Hughes', VAN],
        ['CP-9', 'Auston Matthews', TOR],
        ['CP-10', 'Elias Pettersson', VAN],
        ['CP-11', 'Steve Yzerman', DET],
        ['CP-12', 'Jordan Staal', PIT],
        ['CP-13', 'Rick Nash', CBJ],
        ['CP-14', 'Emily Clark', OTTC],
        ['CP-15', 'Marie-Philip Poulin', MTLV],
      ],
    },
    {
      slug: 'tb',
      name: 'Take a Bow',
      kind: 'insert',
      odds: '1:8',
      cards: [
        ['TB-1', 'Connor McDavid', EDM],
        ['TB-2', 'Igor Shesterkin', NYR],
        ['TB-3', 'Aleksander Barkov', FLA],
        ['TB-4', 'Sidney Crosby', PIT],
        ['TB-5', 'Natalie Spooner', TORS],
        ['TB-6', 'Nick Suzuki', MTL],
        ['TB-7', 'Nathan MacKinnon', COL],
        ['TB-8', 'Patrick Kane', CHI],
        ['TB-9', 'Cale Makar', COL],
        ['TB-10', 'Tim Stutzle', OTT],
        ['TB-11', 'Mark Scheifele', WPG],
        ['TB-12', 'Ella Shelton', NYS],
        ['TB-13', 'William Nylander', TOR],
        ['TB-14', 'Scott Niedermayer', NJD],
        ['TB-15', 'Martin St. Louis', CGY],
      ],
    },
    {
      slug: 'ss',
      name: 'Starting Success',
      kind: 'insert',
      odds: '1:24',
      cards: [
        ['SS-1', 'Auston Matthews', TOR],
        ['SS-2', 'Keith Tkachuk', WPG],
        ['SS-3', 'Morgan Geekie', CAR],
        ['SS-4', 'Jake Guentzel', PIT],
        ['SS-5', 'Vladimir Tarasenko', STL],
        ['SS-6', 'Anze Kopitar', LAK],
        ['SS-7', 'Alex Ovechkin', WSH],
        ['SS-8', 'Mason McTavish', ANA],
        ['SS-9', 'Kirill Kaprizov', MIN],
        ['SS-10', 'Logan Cooley', ARI],
        ['SS-11', 'Elias Pettersson', VAN],
        ['SS-12', 'Dylan Larkin', DET],
        ['SS-13', 'Charlie McAvoy', BOS],
        ['SS-14', 'Shane Doan', WPG],
        ['SS-15', 'Alex Carpenter', NYS],
      ],
    },
    {
      slug: 'dd',
      name: 'Dynamic Debuts',
      kind: 'insert',
      odds: '1:100',
      cards: [
        ['DD-1', 'Taylor Heise', MINF],
        ['DD-2', 'Mario Lemieux', PIT],
        ['DD-3', 'Alex Ovechkin', WSH],
        ['DD-4', 'Sidney Crosby', PIT],
        ['DD-5', 'Igor Shesterkin', NYR],
      ],
    },
    {
      slug: 'da',
      name: 'Debut Autographs',
      kind: 'autograph',
      odds: '1:7,200',
      // 599 exemplaires en tout.
      cards: [
        ['DA-BN', 'Brock Nelson', NYI, 'Autographe · échange postal'],
        ['DA-BT', 'Brady Tkachuk', OTT, 'Autographe · échange postal'],
        ['DA-CL', 'Charlie Lindgren', MTL, 'Autographe · échange postal'],
        ['DA-CV', 'Carter Verhaeghe', TBL, 'Autographe · échange postal'],
        ['DA-CZ', 'Connor Zary', CGY, 'Autographe · échange postal'],
        ['DA-DH', 'Dylan Holloway', EDM, 'Autographe · échange postal'],
        ['DA-KF', 'Kevin Fiala', NSH, 'Autographe · échange postal'],
        ['DA-MC', 'Macklin Celebrini', SJS, 'Autographe · échange postal'],
        ['DA-MK', 'Matthew Knies', TOR, 'Autographe · échange postal'],
        ['DA-NS', 'Nick Suzuki', MTL, 'Autographe · échange postal'],
        ['DA-PK', 'Peyton Krebs', VGK, 'Autographe · échange postal'],
        // Publié « Brind`Amour » (les deux sources) : corrigé.
        ['DA-RB', 'Rod Brind\'Amour', STL, 'Autographe · échange postal', ['Rod Brind`Amour']],
        ['DA-SF', 'Sarah Fillier', NYS, 'Autographe · échange postal'],
        ['DA-TD', 'Thatcher Demko', VAN, 'Autographe · échange postal'],
        // Équipe publiée « Minnesota Forst » (les deux sources) : corrigée.
        ['DA-TH', 'Taylor Heise', MINF, 'Autographe · échange postal'],
        ['DA-WJ', 'Wyatt Johnston', DAL, 'Autographe · échange postal'],
      ],
    },
    {
      slug: 'thds',
      name: 'Debut Season Autographs',
      kind: 'autograph',
      odds: '1:57,408',
      cards: [
        ['THDS-NM', 'Nathan MacKinnon', COL, 'Autographe · échange postal · 25 exemplaires · 1:172,224'],
        ['THDS-SC', 'Sidney Crosby', PIT, 'Autographe · échange postal · 75 exemplaires · 1:57,408'],
      ],
    },
  ],
})
