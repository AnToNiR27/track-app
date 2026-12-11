// Nuvio – Grundliste lose Lebensmittel, Durchschnittswerte pro 100 g (gerundet, nach Bundeslebensmittelschlüssel/USDA).
// [Name, kcal, Eiweiß, Kohlenhydrate, Fett, Suchwörter]
window.FOODS=[
// Milchprodukte
["Skyr natur",63,11,4,.2,"isländisch joghurt"],["Skyr Frucht",80,9,9.5,.2,"skyr erdbeer heidelbeer vanille"],
["Magerquark",67,12,4,.2,"quark mager"],["Speisequark 20 %",109,12.5,3.5,5,"quark halbfett"],["Speisequark 40 %",160,11,3,11.5,"quark sahnequark"],
["Naturjoghurt 3,5 %",61,3.5,4.5,3.5,"joghurt jogurt yoghurt natur"],["Naturjoghurt 1,5 %",47,3.8,4.5,1.5,"joghurt jogurt yoghurt fettarm"],["Griechischer Joghurt 10 %",120,4,4,10,"joghurt greek"],
["Fruchtjoghurt",95,3.3,14,2.8,"joghurt jogurt erdbeer"],["Proteinpudding",75,10,6,1.2,"pudding high protein"],["Pudding Schoko",105,3,17,2.8,"schokopudding"],
["Vollmilch 3,5 %",64,3.3,4.8,3.6,"milch"],["Fettarme Milch 1,5 %",47,3.4,4.9,1.5,"milch"],["Hafermilch",45,.8,6.5,1.5,"haferdrink pflanzenmilch"],["Sojamilch",39,3.3,2.5,1.8,"sojadrink"],
["Buttermilch",37,3.4,4,.5,""],["Kefir",60,3.3,4,3.5,""],["Sahne 30 %",292,2.4,3.2,30,"schlagsahne"],["Saure Sahne",115,3.1,3.6,10,"schmand"],
["Hüttenkäse",98,12,2.7,4.3,"körniger frischkäse cottage"],["Frischkäse natur",250,5.5,3.5,24,"philadelphia"],["Frischkäse leicht",140,8,4,10,""],
["Gouda",356,25,0,28,"käse"],["Emmentaler",380,29,0,30,"käse"],["Mozzarella",250,18,1,19,"käse"],["Mozzarella light",160,19,1,9,"käse"],
["Feta",265,16,1,21.5,"schafskäse käse"],["Parmesan",400,35,0,29,"käse"],["Harzer Käse",112,27,0,.5,"käse"],["Camembert",300,20,.1,24,"käse"],["Butter",741,.7,.6,83,""],
// Eier, Fleisch, Fisch
["Ei (gekocht)",155,13,1.1,11,"eier"],["Rührei",160,11,1.5,12,"eier"],["Spiegelei",196,13.6,.8,15,"eier"],["Eiklar",48,11,.7,0,"eiweiß eier"],
["Hähnchenbrust",110,23,0,1.5,"hühnchen huhn chicken filet"],["Hähnchenschenkel",190,18,0,13,"hühnchen keule"],["Putenbrust",107,24,0,1,"pute truthahn"],
["Rinderhack",250,26,0,17,"hackfleisch"],["Gemischtes Hack",260,20,0,20,"hackfleisch"],["Rindersteak",140,22,0,6,"steak rind"],["Schweineschnitzel",106,22,0,2,"schnitzel schwein"],
["Schnitzel paniert",235,17,13,13,"wiener schnitzel"],["Bratwurst",290,13,1,26,"wurst"],["Wiener Würstchen",260,12,1,23,"würstchen wurst"],["Salami",380,22,1,32,"wurst"],
["Kochschinken",110,19,1,3.5,"schinken"],["Putenbrust Aufschnitt",100,20,1.5,1.5,"aufschnitt"],["Leberwurst",300,13,1.5,27,"wurst"],["Speck",400,15,0,38,"bacon"],
["Lachs",208,20,0,13,"fisch"],["Thunfisch (Dose, natur)",110,25,0,1,"fisch thunfisch"],["Thunfisch in Öl",190,25,0,10,"fisch"],["Seelachs",80,18,0,1,"fisch alaska"],
["Fischstäbchen",200,12,18,9,"fisch"],["Garnelen",80,18,0,1,"shrimps krabben"],["Tofu",120,13,1.5,7,"soja"],["Tempeh",190,19,9,11,""],
// Brot, Getreide, Beilagen
["Vollkornbrot",215,7,38,1.6,"brot"],["Mischbrot",230,6.5,45,1.5,"brot"],["Toastbrot",265,8,48,4,"toast brot"],["Vollkorntoast",250,9,42,4,"toast"],
["Brötchen",270,8.5,53,1.5,"semmel weizenbrötchen"],["Vollkornbrötchen",250,9,44,2.5,"brötchen semmel"],["Laugenbrezel",280,8,56,1.5,"brezel breze"],["Croissant",410,8,45,21,""],
["Knäckebrot",370,10,66,2,""],["Reiswaffel",385,8,81,3,""],["Wrap Tortilla",310,8.5,50,8,"tortilla fladen"],
["Haferflocken",372,13.5,58.7,7,"hafer porridge"],["Müsli ohne Zucker",360,10,60,7,"müsli"],["Schokomüsli",440,9,62,16,"müsli crunchy"],["Cornflakes",380,7,84,1,""],
["Reis (gekocht)",130,2.7,28,.3,"reis"],["Reis (roh)",350,7,78,.6,"reis"],["Nudeln (gekocht)",158,5.8,31,.9,"pasta spaghetti nudeln"],["Nudeln (roh)",355,12.5,71,1.5,"pasta spaghetti"],
["Vollkornnudeln (gekocht)",150,6,28,1,"pasta"],["Kartoffeln (gekocht)",77,2,17,.1,"kartoffel"],["Pommes (Ofen)",160,2.5,24,6,"pommes frites"],["Pommes (frittiert)",290,3.4,36,15,"pommes frites"],
["Bratkartoffeln",150,2.5,20,7,"kartoffel"],["Kartoffelpüree",90,2,13,3.5,"püree kartoffel"],["Süßkartoffel (gekocht)",86,1.6,20,.1,"kartoffel"],
["Couscous (gekocht)",112,3.8,23,.2,""],["Bulgur (gekocht)",83,3,18.6,.2,""],["Quinoa (gekocht)",120,4.4,21,1.9,""],
// Hülsenfrüchte, Nüsse
["Linsen (gekocht)",116,9,20,.4,""],["Kichererbsen (gekocht)",164,8.9,27,2.6,"kichererbse"],["Kidneybohnen (Dose)",90,6.5,13,.5,"bohnen"],["Hummus",250,7,14,18,""],
["Erdnüsse",590,25,13,49,"nüsse"],["Erdnussbutter",600,25,15,50,"peanut butter"],["Mandeln",576,21,22,49,"nüsse"],["Walnüsse",660,15,11,65,"nüsse"],["Cashews",570,18,30,44,"nüsse"],
["Studentenfutter",470,13,40,28,"nüsse"],["Chiasamen",490,17,8,31,"chia"],
// Obst
["Apfel",52,.3,14,.2,"obst"],["Banane",89,1.1,23,.3,"obst"],["Birne",57,.4,15,.1,"obst"],["Orange",47,.9,12,.1,"obst apfelsine"],["Mandarine",53,.8,13,.3,"obst"],
["Erdbeeren",32,.7,7.7,.3,"obst erdbeere"],["Heidelbeeren",57,.7,14,.3,"obst blaubeeren"],["Himbeeren",52,1.2,12,.7,"obst"],["Weintrauben",69,.7,18,.2,"obst trauben"],
["Kiwi",61,1.1,15,.5,"obst"],["Mango",60,.8,15,.4,"obst"],["Ananas",50,.5,13,.1,"obst"],["Wassermelone",30,.6,7.6,.2,"obst melone"],["Pfirsich",39,.9,10,.3,"obst"],
["Datteln (getrocknet)",280,2.5,75,.4,"trockenobst"],["Rosinen",300,3,79,.5,"trockenobst"],
// Gemüse
["Brokkoli",34,2.8,7,.4,"gemüse"],["Gurke",15,.7,3.6,.1,"gemüse"],["Tomate",18,.9,3.9,.2,"gemüse tomaten"],["Paprika",31,1,6,.3,"gemüse"],["Karotte",41,.9,10,.2,"gemüse möhre möhren karotten"],
["Salat (Blattsalat)",15,1.3,2.9,.2,"gemüse eisberg kopfsalat"],["Spinat",23,2.9,3.6,.4,"gemüse"],["Zucchini",17,1.2,3.1,.3,"gemüse"],["Champignons",22,3.1,3.3,.3,"pilze gemüse"],
["Zwiebel",40,1.1,9,.1,"gemüse"],["Mais (Dose)",80,2.9,15,1.2,"gemüse"],["Erbsen",81,5.4,14,.4,"gemüse"],["Blumenkohl",25,1.9,5,.3,"gemüse"],["Avocado",160,2,8.5,14.7,""],
// Fette, Soßen, Aufstriche
["Olivenöl",884,0,0,100,"öl"],["Rapsöl",884,0,0,100,"öl"],["Margarine",720,.2,.5,80,""],["Mayonnaise",680,1,2,75,"mayo"],["Ketchup",110,1.2,25,.2,""],
["Senf",80,5,5,4,""],["Pesto",450,5,6,45,""],["Tomatensoße",50,1.5,8,1.2,"tomatensauce"],["Nutella",540,6,57,31,"nuss-nougat-creme schokocreme"],
["Marmelade",250,.4,60,.1,"konfitüre"],["Honig",305,.3,81,0,""],["Zucker",400,0,100,0,""],
// Süßes, Snacks
["Vollmilchschokolade",535,7.5,57,30,"schokolade"],["Zartbitterschokolade 70 %",580,8,34,43,"schokolade"],["Gummibärchen",340,6.5,77,.1,"haribo fruchtgummi"],
["Kekse",470,6.5,68,19,"butterkekse"],["Chips",535,6,50,34,"kartoffelchips"],["Salzstangen",370,10,75,2.5,""],["Popcorn süß",470,5,75,16,""],
["Eis (Vanille)",200,3.5,24,10,"speiseeis eiscreme"],["Kuchen (Rührkuchen)",380,6,50,17,"kuchen"],["Proteinriegel",350,30,35,10,"riegel"],["Müsliriegel",400,6,65,13,"riegel"],
// Getränke (pro 100 ml)
["Cola",42,0,10.6,0,"getränk"],["Cola Zero",0,0,0,0,"getränk light"],["Orangensaft",43,.7,9,.2,"saft getränk"],["Apfelschorle",24,0,5.5,0,"schorle getränk"],
["Bier",43,.5,3.6,0,"getränk"],["Wein rot",85,.1,2.6,0,"rotwein getränk"],["Kaffee schwarz",2,.1,0,0,"getränk"],["Cappuccino",40,2,3.5,2,"kaffee getränk"],["Latte Macchiato",50,2.6,4,2.5,"kaffee getränk"],
["Proteinshake (mit Wasser)",40,8,1,.5,"whey eiweißshake"],["Whey Proteinpulver",380,75,7,6,"whey eiweißpulver protein"],
// Gerichte
["Pizza Margherita",250,10,30,9,"pizza"],["Döner",215,11,20,10,"döner kebab"],["Spaghetti Bolognese",130,7,16,4,"nudeln pasta"],["Lasagne",150,8,12,8,"nudeln"],
["Currywurst mit Soße",210,9,9,16,"wurst"],["Burger",250,13,25,11,"hamburger"],["Sushi",145,6,25,2,""],["Gemüsesuppe",35,1.5,5,1,"suppe eintopf"],
["Salat mit Dressing",80,1.5,4,6.5,"salat"],["Rührei mit Speck",230,14,1,19,"frühstück"],["Overnight Oats",150,6,22,4,"haferflocken"]
].map(f=>({name:f[0],kcal:f[1],p:f[2],c:f[3],f:f[4],kw:f[5]||""}));
