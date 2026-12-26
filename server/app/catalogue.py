"""An original catalogue: every title, name and plot here is invented.

title | year | minutes | certificate | genres | language | director | cast | scene | colours | popularity | plot
"""
import re

ROWS = """
The Last Tram to Warangal|2024|128|UA|Drama, Mystery|Telugu|Meera Vasanth|Arjun Teja, Lakshmi Rao|city|#1b2a41,#e4572e,#ffc857|97|A night conductor finds the same passenger asleep on the final tram every evening, always one year younger.
Salt Meridian|2025|141|UA|Adventure, Drama|Hindi|Rohan Kapse|Ishaan Dutt, Farah Mistry|waves|#0b3c49,#f2a65a,#f7ecd0|95|Two rival salt traders share one boat across the Rann after a flood erases every road home.
Copper Sky|2023|117|A|Science Fiction, Thriller|English|Dana Okafor|Miles Renner, Ishaan Dutt|orbit|#2d1e2f,#e36414,#f6bd60|94|A satellite repair crew notices that one of the lights below has started answering them.
Monsoon Protocol|2024|122|UA|Thriller, Action|Hindi|Meera Vasanth|Farah Mistry, Dev Anand Pillai|window|#0f2027,#3fb8af,#dad8a7|93|A cyclone forecaster has nine hours to prove that somebody has been editing the weather.
Paper Tigers of Pune|2022|109|U|Comedy, Family|Marathi|Sunil Barve|Neha Kulkarni, Om Bhide|city|#f25f5c,#ffe066,#247ba0|91|Four retired accountants turn a failing newspaper into the most feared crossword in the country.
The Cartographer's Daughter|2021|134|U|Adventure, Family|English|Elise Marchetti|Ruby Tran, Miles Renner|ridge|#264653,#e9c46a,#e76f51|90|When her father's unfinished map starts to redraw itself, Ines follows it past the edge of the page.
Zero Kilometre|2025|104|UA|Action, Thriller|Telugu|Karthik Reddy|Arjun Teja, Sana Iqbal|road|#14080e,#e94f37,#f6f7eb|96|An ambulance driver who has never been late picks up a patient that a whole city wants to miss.
Lanterns Over Hampi|2023|126|U|Romance, Drama|Kannada|Anitha Gowda|Lakshmi Rao, Pranav Hegde|ridge|#3d1f3d,#f28f3b,#ffd5a5|88|A stone restorer and a sound engineer rebuild a temple's lost echo, one note at a time.
Quiet Engines|2022|112|UA|Science Fiction, Drama|English|Dana Okafor|Ruby Tran, Theo Lindqvist|orbit|#0d1b2a,#778da9,#e0e1dd|89|The last mechanic on a sleeping starship starts leaving notes for whoever wakes up first.
Mango Season|2024|98|U|Romance, Comedy|Telugu|Sunitha Prasad|Sana Iqbal, Pranav Hegde|forest|#386641,#f2cc3d,#f2e8cf|92|A fruit inspector allergic to mangoes is posted to the village with the best orchard in the state.
The Understudy|2020|119|A|Thriller, Mystery|English|Elise Marchetti|Neha Kulkarni, Theo Lindqvist|window|#231123,#af1b3f,#f0e2a3|87|On opening night the lead actress vanishes, and her understudy already knows every line that isn't in the script.
Third Umpire|2023|131|U|Drama, Family|Hindi|Rohan Kapse|Dev Anand Pillai, Om Bhide|field|#1b512d,#f4d35e,#faf0ca|90|A disgraced umpire coaches a blind cricket team that hears what the cameras miss.
Night Shift at the Observatory|2021|95|UA|Mystery, Science Fiction|Tamil|Kavya Subramanian|Lakshmi Rao, Theo Lindqvist|orbit|#10002b,#7b2cbf,#ff9e00|86|A caretaker logs a star that nobody else can see, and it logs him back.
Borrowed Thunder|2025|138|UA|Action, Adventure|Hindi|Karthik Reddy|Ishaan Dutt, Farah Mistry|ridge|#22223b,#f2e94e,#c9ada7|95|Smugglers steal a storm in a bottle and discover that the sky keeps very good accounts.
Tea for the Enemy|2019|116|U|Drama, Comedy|English|Anitha Gowda|Miles Renner, Lakshmi Rao|forest|#31572c,#dda15e,#fefae0|82|Two border guards on opposite sides of a hill share one kettle and one very stubborn goat.
Glass Monsoon|2022|107|A|Thriller, Drama|Malayalam|Kavya Subramanian|Pranav Hegde, Sana Iqbal|waves|#003049,#d62828,#eae2b7|85|A diver recovers a phone from a sunken ferry and it begins to ring.
Platform Nine and a Bit|2024|92|U|Comedy, Family|Hindi|Sunil Barve|Om Bhide, Neha Kulkarni|city|#5f0f40,#fb8b24,#e3d8b8|84|A station announcer with stage fright accidentally sends an entire wedding to the wrong state.
Iron Petals|2023|124|A|Action, Drama|Tamil|Karthik Reddy|Sana Iqbal, Dev Anand Pillai|field|#2b2d42,#ef233c,#edf2f4|88|A florist's delivery route has always been the perfect cover, until a customer orders the wrong bouquet.
The Slow Comet|2020|101|U|Family, Science Fiction|English|Elise Marchetti|Ruby Tran, Om Bhide|orbit|#073b4c,#ffd166,#ef476f|81|A comet arrives sixty years late, and the only person still waiting for it is nine.
House of Small Hours|2021|103|A|Horror, Mystery|English|Theo Marsh|Neha Kulkarni, Miles Renner|window|#0b090a,#a4161a,#d3d3d3|86|Every clock in the inherited house is right, but each one is right about a different night.
Kite Line|2022|114|U|Drama, Family|Gujarati|Rohan Kapse|Farah Mistry, Om Bhide|field|#0077b6,#ffb703,#fdf0d5|83|The best kite maker in Ahmedabad must cut the string on the one kite she cannot remake.
Dead Reckoning Street|2024|111|A|Thriller, Action|English|Dana Okafor|Theo Lindqvist, Farah Mistry|road|#1a1a1d,#c3073f,#e8e6e3|90|A blindfolded courier memorises one city block and has to escape it from the inside.
Saffron and Static|2025|118|UA|Romance, Science Fiction|Hindi|Anitha Gowda|Ishaan Dutt, Sana Iqbal|city|#2a1a5e,#f45905,#fbe555|91|A radio host in 1999 falls for a caller who keeps mentioning songs from next year.
The Well Below|2019|97|A|Horror, Thriller|Telugu|Theo Marsh|Arjun Teja, Lakshmi Rao|forest|#0a1612,#4f772d,#ecf39e|85|The village well was sealed for a reason. The reason has learned to knock politely.
Northbound Goats|2023|89|U|Comedy, Adventure|English|Sunitha Prasad|Ruby Tran, Pranav Hegde|ridge|#5b8e7d,#f4e285,#bc4b51|80|A city lawyer inherits two hundred goats and one non-negotiable delivery date.
A Theory of Ladders|2021|121|UA|Drama, Romance|Bengali|Kavya Subramanian|Neha Kulkarni, Ishaan Dutt|window|#3a2e39,#f4d8cd,#f15152|79|A mathematician and a window cleaner disagree about whether everything that goes up is trying to.
Red Dust Relay|2022|127|UA|Science Fiction, Adventure|English|Dana Okafor|Miles Renner, Ruby Tran|desert|#641220,#e85d04,#faa307|89|Six runners carry one battery across Mars, and only five of them know that it's empty.
Midnight Dosa Club|2024|94|U|Comedy, Drama|Tamil|Sunitha Prasad|Dev Anand Pillai, Lakshmi Rao|city|#1d3557,#e63946,#f1faee|87|An insomniac chef opens a restaurant for people who have nowhere to be at 3 a.m.
Desert Radio|2020|108|UA|Drama, Mystery|Hindi|Rohan Kapse|Farah Mistry, Arjun Teja|desert|#7f4f24,#ddb892,#283618|78|Somewhere in the Thar a station plays requests that nobody has made yet.
Undertow Hotel|2023|115|A|Horror, Thriller|Malayalam|Theo Marsh|Sana Iqbal, Pranav Hegde|waves|#012a4a,#61a5c2,#e5383b|84|The guests check out every morning. The sea checks in every night.
The Sixth Fielder|2021|106|U|Family, Comedy|English|Sunil Barve|Om Bhide, Ruby Tran|field|#2d6a4f,#ffbf69,#ffffff|77|A scarecrow gets signed by a village cricket team and quietly wins them the league.
Parallel Parking|2025|99|UA|Comedy, Science Fiction|Hindi|Sunitha Prasad|Ishaan Dutt, Neha Kulkarni|road|#3c096c,#ff6d00,#ffd6a5|89|A driving instructor's worst student keeps reversing into slightly different universes.
Blackout Raga|2022|132|UA|Drama, Romance|Hindi|Anitha Gowda|Lakshmi Rao, Ishaan Dutt|window|#1c1124,#d4a373,#e9edc9|86|During a city's longest power cut, two rival singers can only practise with each other.
Hill Station Zero|2024|113|A|Horror, Science Fiction|English|Theo Marsh|Theo Lindqvist, Sana Iqbal|ridge|#1f2421,#49a078,#dce1de|83|The fog rolls in at four. At five it asks for the visitor register.
Counterfeit Summer|2023|120|A|Thriller, Romance|Hindi|Meera Vasanth|Farah Mistry, Ishaan Dutt|desert|#9b2226,#ee9b00,#e9d8a6|88|A forger falls for the detective buying her paintings, and starts signing them.
Tiny Republic|2020|96|U|Family, Comedy|Marathi|Sunil Barve|Neha Kulkarni, Ruby Tran|field|#457b9d,#ffd60a,#f1faee|76|Eleven children declare their apartment terrace independent and are alarmed when embassies open.
Freight|2021|118|A|Action, Thriller|Tamil|Karthik Reddy|Arjun Teja, Dev Anand Pillai|road|#212529,#f77f00,#adb5bd|87|Twenty containers, one bomb, and a crane operator who can only read half the manifest.
Low Tide Letters|2019|110|U|Romance, Mystery|Malayalam|Kavya Subramanian|Pranav Hegde, Farah Mistry|waves|#05668d,#f0f3bd,#ff7f51|80|Bottles wash ashore with replies to letters she never sent.
The Banyan Verdict|2024|136|UA|Drama, Thriller|Telugu|Meera Vasanth|Lakshmi Rao, Arjun Teja|forest|#132a13,#ecb365,#f7f4e9|92|A village court has met under the same tree for two centuries. Tonight the tree is the witness.
Ferrofluid|2025|125|UA|Science Fiction, Action|English|Dana Okafor|Ruby Tran, Theo Lindqvist|desert|#0c0f0a,#41ead4,#ff206e|93|A lab accident gives a city's traffic a single, impatient mind.
"""


def split(text: str) -> list[str]:
    return [part.strip() for part in text.split(",")]


def film(i: int, row: str) -> dict:
    title, year, runtime, certificate, genres, language, director, cast, scene, colors, popularity, overview = row.split("|")
    ratings = 40 + (i * 37) % 160
    return {
        "slug": re.sub(r"[^a-z0-9]+", "-", title.lower().replace("'", "")),
        "title": title, "year": int(year), "runtime": int(runtime), "certificate": certificate,
        "genres": split(genres), "language": language, "director": director, "cast": split(cast), "overview": overview,
        "art": {"scene": scene, "colors": split(colors)}, "popularity": int(popularity),
        "ratingCount": ratings, "ratingSum": round(ratings * (3 + (i * 7) % 18 / 10)),
        "video": f"{scene}.mp4",
    }


CATALOGUE = [film(i, row) for i, row in enumerate(ROWS.strip().splitlines())]
