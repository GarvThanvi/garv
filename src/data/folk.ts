// Everyone you can talk to in the forest, and everything they say. Edit this file to change a conversation.
//
// A conversation is a set of numbered pages. Each page is what they say, then the replies you can pick from.
// A reply goes `to` another page, or ends the talk if there isn't one. `sets` remembers something for later;
// `needs` and `unless` show a reply only when something is, or isn't, remembered.

export type Reply = { say: string; to?: string; sets?: string; needs?: string; unless?: string };
export type Page = { says: string; replies: Reply[] };
export type Folk = {
  name: string;
  pitch: number; // of their voice
  /** The first one whose `needs` is remembered is where they start. */
  opens: { needs?: string; page: string }[];
  pages: Record<string, Page>;
};
export type Who = "aldric" | "maren" | "tobb" | "wren" | "osric" | "anselm";

export const folk: Record<Who, Folk> = {
  // The smith. Blunt, and good at his work.
  aldric: {
    name: "Aldric",
    pitch: 150,
    opens: [{ needs: "sharp", page: "after" }, { needs: "met aldric", page: "again" }, { page: "hello" }],
    pages: {
      hello: {
        says: "That's old plate you're wearing. Whose work is it?",
        replies: [
          { say: "My father's smith made it.", to: "father", sets: "met aldric" },
          { say: "I took it from a dead man.", to: "dead", sets: "met aldric" },
          { say: "I don't remember.", to: "forgot", sets: "met aldric" },
        ],
      },
      father: {
        says: "He knew his trade. See the rivets? Set by hand, every one. Is he still working?",
        replies: [{ say: "He died in the first winter of the war.", to: "sorry" }, { say: "I never went back to find out.", to: "goback" }],
      },
      dead: {
        says: "Well. It fits you better than it fitted him, then. Does it bother you?",
        replies: [{ say: "Only when it's quiet.", to: "sorry" }, { say: "It's steel. It doesn't care.", to: "steel" }],
      },
      forgot: { says: "Then you've worn it too long. What do you do when you take it off?", replies: [{ say: "I don't take it off.", to: "steel" }, { say: "Sit by the fire. Same as now.", to: "sorry" }] },
      sorry: { says: "Hm. Hand me your sword a moment, would you? I can hear it's blunt from here.", replies: [{ say: "Here. Be kind to it.", to: "grind", sets: "sharp" }, { say: "It's fine as it is.", to: "fine" }] },
      goback: { says: "You should. Smiths don't mind bad news. They mind no news. Now, that sword of yours is blunt. Shall I?", replies: [{ say: "Go on, then.", to: "grind", sets: "sharp" }, { say: "Leave it blunt.", to: "fine" }] },
      steel: { says: "Steel cares. It rusts, doesn't it? Give me the sword. I'll put an edge back on it.", replies: [{ say: "All right.", to: "grind", sets: "sharp" }, { say: "I've no one left to cut.", to: "fine" }] },
      grind: { says: "There. That'll go through oak in one blow. Tobb has logs that need splitting, if you want to try it.", replies: [{ say: "What do I owe you?", to: "owe" }, { say: "Thank you, Aldric.", to: "bye" }] },
      owe: { says: "Nothing. It was bothering me.", replies: [{ say: "Farewell." }] },
      fine: { says: "Suit yourself. The offer stands as long as the fire does.", replies: [{ say: "I'll think about it." }] },
      bye: { says: "Mind your fingers.", replies: [{ say: "Farewell." }] },
      again: {
        says: "Back again. Do you want that edge or not?",
        replies: [
          { say: "Yes. Sharpen it.", to: "grind", sets: "sharp" },
          { say: "What are you making?", to: "making" },
          { say: "Just passing." },
        ],
      },
      after: {
        says: "How's the edge holding?",
        replies: [
          { say: "One blow, like you said.", to: "proud", needs: "split" },
          { say: "I haven't used it yet.", to: "good" },
          { say: "What are you making?", to: "making" },
          { say: "There's a sword stuck in a stone, west of here.", to: "stone", needs: "stone" },
        ],
      },
      proud: { says: "Of course one blow. What did you think I was doing, tickling it?", replies: [{ say: "Never doubted it." }] },
      good: { says: "Best news I've had from a knight in years.", replies: [{ say: "Farewell." }] },
      making: { says: "A hinge. Everyone asks for swords and then their doors fall off. Would you rather I made something grand?", replies: [{ say: "No. Doors matter.", to: "doors" }, { say: "A little, yes.", to: "grand" }] },
      doors: { says: "You're the first knight to say so.", replies: [{ say: "I've lost a castle to a bad hinge.", to: "castle" }, { say: "Good luck with it." }] },
      castle: { says: "Ha! Now that I believe.", replies: [{ say: "Farewell, Aldric." }] },
      grand: { says: "Then hold a grand funeral and I'll make the nails.", replies: [{ say: "Fair enough." }] },
      stone: { says: "Aye. I put it there. It was the worst sword I ever made and I didn't want it going anywhere. Did you pull it?", replies: [{ say: "I tried.", to: "tried" }, { say: "I'd never.", to: "never" }] },
      tried: { says: "They all do. One of them wanted to be king of somewhere.", replies: [{ say: "Your secret's safe." }] },
      never: { says: "You've got moss on your gauntlets.", replies: [{ say: "...Farewell, Aldric." }] },
    },
  },

  // The herbalist. Kind, and doesn't waste words.
  maren: {
    name: "Maren",
    pitch: 262,
    opens: [
      { needs: "gave ring", page: "ringed" }, { needs: "gave caps", page: "fed" }, { needs: "has caps", page: "caps" }, { needs: "asked caps", page: "waiting" }, { needs: "met maren", page: "again" }, { page: "hello" },
    ],
    pages: {
      hello: {
        says: "You walk like something hurts. Which is it, the knee or the shoulder?",
        replies: [
          { say: "The knee.", to: "knee", sets: "met maren" },
          { say: "The shoulder.", to: "shoulder", sets: "met maren" },
          { say: "Neither.", to: "neither", sets: "met maren" },
          { say: "Is this your ring?", to: "ring", needs: "ring", sets: "met maren" },
        ],
      },
      knee: { says: "Stairs or horses?", replies: [{ say: "Kneeling, mostly.", to: "kneel" }, { say: "A horse. She fell first.", to: "horse" }] },
      kneel: { says: "To kings?", replies: [{ say: "Three of them.", to: "need" }, { say: "To gravestones.", to: "need" }] },
      horse: { says: "What was her name?", replies: [{ say: "Marigold.", to: "marigold" }, { say: "I'd rather not say.", to: "need" }] },
      marigold: { says: "That's a good name for a horse. I grow them by the fence, if you'd ever like some.", replies: [{ say: "I would. Thank you.", to: "need" }] },
      shoulder: { says: "The shield side. It always is. Do you sleep on it?", replies: [{ say: "I don't sleep much.", to: "need" }, { say: "I sleep sitting up.", to: "need" }] },
      neither: { says: "Then it's the other thing. I can't put that in a jar. What helps?", replies: [{ say: "The fire.", to: "need" }, { say: "Walking.", to: "need" }, { say: "Being asked.", to: "asked" }] },
      asked: { says: "Then I'll keep asking.", replies: [{ say: "Can I do something for you?", to: "need" }] },
      need: { says: "This broth is missing something. Red caps grow near the trees, white spots on top. Would you bring me three?", replies: [{ say: "I'll find them.", to: "thanks", sets: "asked caps" }, { say: "Aren't those poisonous?", to: "poison" }, { say: "Not today.", to: "notnow" }] },
      poison: { says: "To you, yes. I know what to do with them. Three, please.", replies: [{ say: "I'll find them.", to: "thanks", sets: "asked caps" }, { say: "I'll leave it to you.", to: "notnow" }] },
      thanks: { says: "Look by the big trees, not on the paths. And don't lick your gloves.", replies: [{ say: "I wasn't going to." }] },
      notnow: { says: "That's all right. The pot isn't going anywhere.", replies: [{ say: "Farewell." }] },
      again: { says: "There you are. How is it today?", replies: [{ say: "Better.", to: "need" }, { say: "The same.", to: "need" }, { say: "Whose cat is that?", to: "cat" }, { say: "Is this your ring?", to: "ring", needs: "ring" }] },
      cat: { says: "Soot? Nobody's. He came with the bench. Did he let you touch him?", replies: [{ say: "He purred.", to: "purred", needs: "petted cat" }, { say: "I didn't dare.", to: "dare" }] },
      purred: { says: "Then you're trusted. He bit the last knight.", replies: [{ say: "I'm honoured." }] },
      dare: { says: "Three kings and a siege, and you're afraid of Soot.", replies: [{ say: "I've seen his eyes." }] },
      waiting: { says: "Any red caps yet?", replies: [{ say: "Still looking.", to: "hint" }, { say: "Where do they grow?", to: "hint" }, { say: "Is this your ring?", to: "ring", needs: "ring" }] },
      hint: { says: "One always comes up near the fire. Another by the shrine. There's usually one behind Aldric's. After that, follow your nose.", replies: [{ say: "Back soon." }] },
      caps: { says: "You found them! Three, and none of them squashed. Will you stay for a bowl?", replies: [{ say: "Gladly.", to: "bowl", sets: "gave caps" }, { say: "Is it safe?", to: "safe", sets: "gave caps" }] },
      safe: { says: "It's safe if I say it's safe. Sit. Eat.", replies: [{ say: "Yes, ma'am.", to: "bowl" }] },
      bowl: { says: "Well?", replies: [{ say: "It tastes like home.", to: "home" }, { say: "It tastes like a boot.", to: "boot" }] },
      home: { says: "Good. That's what was missing.", replies: [{ say: "Thank you, Maren." }] },
      boot: { says: "Ha. Honest men get seconds.", replies: [{ say: "Please, no." }] },
      fed: { says: "You look better fed. What do you need?", replies: [{ say: "Is this your ring?", to: "ring", needs: "ring" }, { say: "Whose cat is that?", to: "cat" }, { say: "Only to say hello.", to: "hi" }] },
      hi: { says: "Hello, then.", replies: [{ say: "Hello." }] },
      ring: { says: "Oh. Where did you... I dropped that off the dock eleven years ago. My husband laughed so hard he nearly followed it in.", replies: [{ say: "It's yours.", to: "ring2", sets: "gave ring" }, { say: "Osric said you'd want it.", to: "ring2", sets: "gave ring" }] },
      ring2: { says: "I don't have anything to give you for this.", replies: [{ say: "You asked about my knee.", to: "ring3" }, { say: "I don't need anything.", to: "ring3" }] },
      ring3: { says: "Come by whenever you like. There'll be a bowl.", replies: [{ say: "I will." }] },
      ringed: { says: "It still fits. Can you believe that? Come, warm your hands.", replies: [{ say: "I have your red caps.", to: "bowl", sets: "gave caps", needs: "has caps", unless: "gave caps" }, { say: "Only for a moment." }, { say: "Whose cat is that?", to: "cat" }] },
    },
  },

  // The woodcutter. Cheerful, tired, Wren's father.
  tobb: {
    name: "Tobb",
    pitch: 176,
    opens: [{ needs: "split", page: "split" }, { needs: "met tobb", page: "again" }, { page: "hello" }],
    pages: {
      hello: {
        says: "Morning! Or whatever it is. Are you any good with an axe?",
        replies: [
          { say: "I'm good with a sword.", to: "sword", sets: "met tobb" },
          { say: "How hard can it be?", to: "hard", sets: "met tobb" },
          { say: "I came for the quiet.", to: "quiet", sets: "met tobb" },
        ],
      },
      sword: { says: "Same thing, but the logs don't hit back. There's a spare block over there. Be my guest.", replies: [{ say: "I might.", to: "daughter" }, { say: "My sword is not for logs.", to: "notlogs" }] },
      notlogs: { says: "What's it for these days?", replies: [{ say: "...Logs, I suppose.", to: "daughter" }, { say: "Leaning on.", to: "daughter" }] },
      hard: { says: "It isn't. It's just every day. There's a spare block if you want to find out.", replies: [{ say: "I'll have a go.", to: "daughter" }, { say: "Another time.", to: "daughter" }] },
      quiet: { says: "Then you've come to the wrong house. Have you met my daughter?", replies: [{ say: "Not yet.", to: "daughter" }, { say: "I heard her from the stream.", to: "daughter" }] },
      daughter: { says: "That's Wren, running after the hens. She thinks you're here to fight a dragon. Did you ever see one?", replies: [{ say: "No. Tell her yes.", to: "yes" }, { say: "Once. It was a big lizard.", to: "lizard" }, { say: "There's no such thing.", to: "nosuch" }] },
      yes: { says: "You're a good man.", replies: [{ say: "Good luck with the wood." }] },
      lizard: { says: "Don't you dare tell her that.", replies: [{ say: "Your secret's safe." }] },
      nosuch: { says: "She'll argue. I've lost that one four times this week.", replies: [{ say: "Farewell, Tobb." }] },
      again: { says: "Still here! Do you need wood for that fire of yours?", replies: [{ say: "Always.", to: "wood" }, { say: "How's Wren?", to: "wren" }, { say: "I'm all right." }] },
      wood: { says: "Split some and it's yours. That's the going rate.", replies: [{ say: "Fair." }] },
      wren: { says: "A hen's gone missing, so the world has ended. Brown one. If you see her, for pity's sake pick her up.", replies: [{ say: "I'll keep an eye out." }, { say: "She's home now.", to: "home", needs: "hen home" }] },
      home: { says: "I heard. Everyone heard. Thank you.", replies: [{ say: "My pleasure." }] },
      split: {
        says: "I saw that! Right down the middle. Do you want a job?",
        replies: [
          { say: "What does it pay?", to: "pay" },
          { say: "I've had enough of orders.", to: "orders" },
          { say: "How's Wren?", to: "wren" },
        ],
      },
      pay: { says: "Eggs. When the hens feel like it.", replies: [{ say: "Better than the last king.", to: "king" }, { say: "I'll think about it." }] },
      king: { says: "What did he pay?", replies: [{ say: "He thanked me.", to: "thanked" }] },
      thanked: { says: "...I'll put in some cheese.", replies: [{ say: "Farewell, Tobb." }] },
      orders: { says: "No orders here. Just winter coming. Winter's the only one I answer to.", replies: [{ say: "It's a fair master." }, { say: "I've met worse." }] },
    },
  },

  // Seven years old, and in charge.
  wren: {
    name: "Wren",
    pitch: 420,
    opens: [{ needs: "hen home", page: "hero" }, { needs: "met wren", page: "again" }, { page: "hello" }],
    pages: {
      hello: {
        says: "Are you a REAL knight?",
        replies: [
          { say: "I am.", to: "real", sets: "met wren" },
          { say: "I used to be.", to: "used", sets: "met wren" },
          { say: "No. I'm a kettle.", to: "kettle", sets: "met wren" },
        ],
      },
      real: { says: "Where's your horse?", replies: [{ say: "She's resting.", to: "resting" }, { say: "I walk now.", to: "walk" }] },
      used: { says: "You can't stop being one. That's not how it works. You've still got the hat.", replies: [{ say: "It's a helmet.", to: "helmet" }, { say: "I suppose I do.", to: "duchess" }] },
      kettle: { says: "Kettles don't have swords!", replies: [{ say: "The good ones do.", to: "duchess" }, { say: "You've caught me.", to: "duchess" }] },
      resting: { says: "For how long?", replies: [{ say: "A good while.", to: "duchess" }] },
      walk: { says: "Me too. We're the same.", replies: [{ say: "So we are.", to: "duchess" }] },
      helmet: { says: "It's a hat made of metal.", replies: [{ say: "...Yes.", to: "duchess" }] },
      duchess: { says: "Duchess is missing. She's a hen. She's brown and she's very important. Can you find her?", replies: [{ say: "On my honour.", to: "honour", sets: "asked hen" }, { say: "Where did you see her last?", to: "where", sets: "asked hen" }, { say: "Can't your father look?", to: "father", sets: "asked hen" }] },
      honour: { says: "You have to bring her to ME. Not to Papa. He'll make soup.", replies: [{ say: "Understood." }] },
      where: { says: "She likes the big stones. The old ones, past Aldric's. She thinks she's a queen.", replies: [{ say: "I'll bring her back." }] },
      father: { says: "He says she'll come home by herself. That's what he said about the OTHER hen.", replies: [{ say: "I'll find her." }] },
      again: { says: "Did you find Duchess?", replies: [{ say: "Not yet. Where should I look?", to: "where", sets: "asked hen" }, { say: "Did you ever see a dragon?", to: "dragon" }] },
      dragon: { says: "No. Have YOU?", replies: [{ say: "Yes. Enormous.", to: "enormous" }, { say: "Only a lizard.", to: "lizard" }] },
      enormous: { says: "I KNEW it.", replies: [{ say: "Don't tell your father." }] },
      lizard: { says: "That's just a baby one.", replies: [{ say: "I hadn't thought of that." }] },
      hero: {
        says: "Duchess says thank you. She didn't say it out loud.",
        replies: [
          { say: "Tell her she's welcome.", to: "told" },
          { say: "What will you be when you grow up?", to: "grow" },
          { say: "Look after her." },
        ],
      },
      told: { says: "She knows.", replies: [{ say: "Farewell, Wren." }] },
      grow: { says: "A knight. But with more hens.", replies: [{ say: "That's the right number of hens.", to: "right" }, { say: "It's a hard life.", to: "hardlife" }] },
      right: { says: "How many did you have?", replies: [{ say: "None.", to: "none" }] },
      none: { says: "Oh. That's why you're sad.", replies: [{ say: "...That may be it." }] },
      hardlife: { says: "I had to clean the hen house ALONE.", replies: [{ say: "Then you're ready." }] },
    },
  },

  // The fisherman. In no hurry at all.
  osric: {
    name: "Osric",
    pitch: 128,
    opens: [{ needs: "gave ring", page: "gavering" }, { needs: "ring", page: "ring" }, { needs: "caught", page: "caught" }, { needs: "met osric", page: "again" }, { page: "hello" }],
    pages: {
      hello: {
        says: "Step softly. The fish can hear armour. Do you fish?",
        replies: [
          { say: "Not since I was a boy.", to: "boy", sets: "met osric" },
          { say: "What are you catching?", to: "catching", sets: "met osric" },
          { say: "I sit and stare at fires.", to: "fires", sets: "met osric" },
        ],
      },
      boy: { says: "Who taught you?", replies: [{ say: "My brother.", to: "brother" }, { say: "Nobody. It showed.", to: "nobody" }] },
      brother: { says: "Is he about?", replies: [{ say: "No.", to: "no" }, { say: "In a way.", to: "no" }] },
      no: { says: "Mine neither. I still leave him the good end of the dock. The other rod's his. You can use it, if you like.", replies: [{ say: "I'd be honoured.", to: "how" }, { say: "Not today.", to: "stay" }] },
      nobody: { says: "Best way to learn. There's a spare rod beside me. Go on.", replies: [{ say: "What do I do?", to: "how" }, { say: "Maybe later.", to: "stay" }] },
      catching: { says: "Nothing. I've been catching it since dawn. It's going very well.", replies: [{ say: "You don't mind?", to: "mind" }, { say: "Can I catch some too?", to: "how" }] },
      mind: { says: "If I wanted fish I'd use a net. What do you do when you want nothing?", replies: [{ say: "I'm still learning.", to: "learning" }, { say: "I keep the fire going.", to: "fires" }] },
      learning: { says: "Then sit. That's the whole lesson.", replies: [{ say: "Show me the rod.", to: "how" }, { say: "Thank you, Osric." }] },
      fires: { says: "Same work. Mine's only wetter.", replies: [{ say: "Can I try the spare rod?", to: "how" }, { say: "Good luck." }] },
      how: { says: "Cast, then wait. When the float goes under, pull. Not before. Everyone pulls before.", replies: [{ say: "Got it." }] },
      stay: { says: "The dock's free. Stay as long as you like.", replies: [{ say: "Thank you." }] },
      again: { says: "Still nothing. Isn't it wonderful?", replies: [{ say: "How does the rod work?", to: "how" }, { say: "What's the best thing you've caught?", to: "best" }, { say: "It's quiet here.", to: "quiet" }] },
      best: { says: "A cold, the year my son was born. Three weeks indoors with him. Best three weeks I ever had.", replies: [{ say: "Where is he now?", to: "son" }, { say: "I meant fish.", to: "fish" }] },
      son: { says: "At sea. He says a pond isn't enough. He'll learn.", replies: [{ say: "Or he won't.", to: "wont" }, { say: "I hope he writes." }] },
      wont: { says: "Or he won't. That's all right too.", replies: [{ say: "Farewell, Osric." }] },
      fish: { says: "Oh. No, they're all about the same.", replies: [{ say: "Right." }] },
      quiet: { says: "It was. Then you came clanking down the planks.", replies: [{ say: "Sorry.", to: "sorry" }, { say: "The fish started it." }] },
      sorry: { says: "Don't be. A dock wants two people on it.", replies: [{ say: "I'll come back." }] },
      caught: { says: "You put it back! Most don't. Why?", replies: [{ say: "It looked busy.", to: "busy" }, { say: "I've done enough harm.", to: "harm" }, { say: "I'm not hungry.", to: "hungry" }] },
      busy: { says: "Ha! They do, don't they.", replies: [{ say: "Farewell, Osric." }] },
      harm: { says: "Well. That's one fish who'd say otherwise.", replies: [{ say: "That helps, oddly." }] },
      hungry: { says: "See Maren, then. She'll fix that. She fixes it whether you ask or not.", replies: [{ say: "I'll pay her a visit." }] },
      ring: { says: "Let me see that. Silver, with a leaf on it... That's Maren's. She lost it off this very dock.", replies: [{ say: "I'll take it to her.", to: "take" }, { say: "It could buy me a horse.", to: "buy" }] },
      take: { says: "She'll say it's nothing. It isn't nothing.", replies: [{ say: "I understand." }] },
      buy: { says: "It could. You wouldn't like the ride.", replies: [{ say: "...I'll take it to her." }] },
      gavering: { says: "I heard her laugh from here. All the way across the water. That was you, wasn't it?", replies: [{ say: "It was the fish, really.", to: "really" }, { say: "It was your brother's rod.", to: "rod" }] },
      really: { says: "I'll thank them for you.", replies: [{ say: "Farewell, Osric." }] },
      rod: { says: "...So it was.", replies: [{ say: "Farewell, my friend." }] },
    },
  },

  // The monk. Reads all day, and asks the hard questions.
  anselm: {
    name: "Brother Anselm",
    pitch: 196,
    opens: [{ needs: "rang", page: "rang" }, { needs: "met anselm", page: "again" }, { page: "hello" }],
    pages: {
      hello: {
        says: "One moment. I'm nearly at the end of the page... There. Do you read, sir?",
        replies: [
          { say: "When I can find a book.", to: "read", sets: "met anselm" },
          { say: "Only maps.", to: "maps", sets: "met anselm" },
          { say: "I never learned.", to: "never", sets: "met anselm" },
        ],
      },
      read: { says: "What kind do you like?", replies: [{ say: "Ones where nobody wins.", to: "wins" }, { say: "Ones with a good horse.", to: "horse" }, { say: "Short ones.", to: "short" }] },
      wins: { says: "So, histories. This one is about a man who builds a wall for forty years and then can't remember which side he lives on.", replies: [{ say: "How does it end?", to: "end" }, { say: "I think I've met him.", to: "met" }] },
      horse: { says: "In my experience the horse dies in the third chapter.", replies: [{ say: "In mine too.", to: "met" }] },
      short: { says: "A wise man. The long ones are only short ones that lost their nerve.", replies: [{ say: "What's this one about?", to: "wins" }] },
      maps: { says: "A map is a book with one question in it. Where are you going?", replies: [{ say: "Nowhere, for once.", to: "nowhere" }, { say: "Back to the fire.", to: "nowhere" }, { say: "I was hoping you'd know.", to: "know" }] },
      never: { says: "I could teach you. It takes a winter. What would you want to read first?", replies: [{ say: "The letters I kept.", to: "letters" }, { say: "My own name.", to: "letters" }] },
      letters: { says: "Then we'll start there. Come when the snow does. Bring the letters, or don't.", replies: [{ say: "Thank you, Brother.", to: "bell" }] },
      end: { says: "He leaves a gate in it.", replies: [{ say: "I like that.", to: "bell" }, { say: "That took him forty years?", to: "forty" }] },
      forty: { says: "It takes most of us longer.", replies: [{ say: "Hm.", to: "bell" }] },
      met: { says: "Then may I ask you something? What did you think it would be like, when it was over?", replies: [{ say: "Louder.", to: "louder" }, { say: "I didn't think I'd see it.", to: "see" }, { say: "Is it over?", to: "over" }] },
      louder: { says: "Yes. Everyone says that.", replies: [{ say: "I don't mind the quiet now.", to: "bell" }] },
      see: { says: "And yet here you are, asking a monk about books.", replies: [{ say: "Here I am.", to: "bell" }] },
      over: { says: "You sat down, didn't you? I think that's how one ends.", replies: [{ say: "Perhaps.", to: "bell" }] },
      nowhere: { says: "The hardest road there is. You seem to be managing.", replies: [{ say: "The fire helps.", to: "bell" }] },
      know: { says: "I know where the bench is. I've built a whole life on it.", replies: [{ say: "It's a good bench.", to: "bell" }] },
      bell: { says: "Would you do me a kindness? The bell wants ringing, and my knees want sitting. Just pull the rope.", replies: [{ say: "What's it for?", to: "for" }, { say: "Of course." }] },
      for: { says: "So that everyone in the wood knows someone is here. That's all it's ever been for.", replies: [{ say: "I'll ring it." }] },
      again: { says: "Ah, you're back. The bell's still quiet, and I'm still sitting.", replies: [{ say: "I'll ring it now." }, { say: "What are you reading?", to: "wins" }, { say: "What do you make of the shrine by the stream?", to: "shrine" }] },
      shrine: { says: "Nobody remembers who it's for. People light the candles anyway. I find that more convincing than most sermons.", replies: [{ say: "So do I." }, { say: "I lit them.", to: "lit", needs: "candles" }] },
      lit: { says: "Who for?", replies: [{ say: "The ones on the bridge.", to: "bridge" }, { say: "Whoever it is.", to: "whoever" }] },
      bridge: { says: "...I'll say their names tonight, if you'll tell them to me.", replies: [{ say: "I'll write them down." }] },
      whoever: { says: "They'll be glad of it.", replies: [{ say: "Goodnight, Brother." }] },
      rang: {
        says: "I heard you. Did you see the birds go up? They complain every time.",
        replies: [
          { say: "Did anyone answer?", to: "answer" },
          { say: "What are you reading now?", to: "now" },
          { say: "What do you make of the shrine by the stream?", to: "shrine" },
        ],
      },
      answer: { says: "Aldric hit his anvil twice. That's him saying good day. You've been introduced.", replies: [{ say: "That's all it takes?", to: "all" }, { say: "Good day to him, then." }] },
      all: { says: "That's all it takes.", replies: [{ say: "Farewell, Brother." }] },
      now: { says: "The same page. You keep being more interesting.", replies: [{ say: "I'll leave you to it." }] },
    },
  },
};
