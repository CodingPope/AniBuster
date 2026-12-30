import { EMPTY_CARD, type MembershipCard } from "@/lib/card/card";

/** Made-up customers. Add one whenever the store gets somebody's taste wrong, so the mistake can't come back unnoticed. */

export interface EvalCard {
  name: string;
  card: MembershipCard;
}

const customer = (name: string, favorites: string[], more: Partial<MembershipCard> = {}): EvalCard =>
  ({ name, card: { ...EMPTY_CARD, favorites, ...more } });

export const EVAL_CARDS: readonly EvalCard[] = [
  // One clear taste
  customer("crime dramas", ["Breaking Bad", "The Wire", "Better Call Saul"]),
  customer("puzzle-box sci-fi", ["Dark", "Severance", "Westworld"], { time: "short" }),
  customer("workplace comedies", ["The Office", "Parks and Recreation", "Abbott Elementary"], { time: "short" }),
  customer("epic fantasy", ["Game of Thrones", "The Lord of the Rings", "The Witcher"], { time: "haul" }),
  customer("sad romances", ["Past Lives", "Normal People", "Eternal Sunshine of the Spotless Mind"], { time: "movie" }),
  customer("sports underdogs", ["Ted Lasso", "Friday Night Lights", "Rocky"], { time: "haul" }),
  customer("horror", ["Hereditary", "The Haunting of Hill House", "Midsommar"], { time: "short", experience: "few" }),
  customer("cozy", ["The Great British Bake Off", "Gilmore Girls", "Paddington"], { time: "short" }),
  customer("war and politics", ["Andor", "Band of Brothers", "The Expanse"], { time: "haul", experience: "few" }),
  customer("music", ["Whiplash", "Almost Famous", "School of Rock"], { time: "short" }),
  customer("family films", ["Coco", "Inside Out", "The Iron Giant"], { time: "movie" }),
  customer("serial killers", ["Mindhunter", "True Detective", "Zodiac"]),
  // Tastes that pull in different directions
  customer("dark and silly", ["Succession", "What We Do in the Shadows", "Fargo"]),
  customer("gentle and brutal", ["Bluey", "The Last of Us", "Arcane"], { time: "short" }),
  customer("everything", ["Mad Max: Fury Road", "Pride and Prejudice", "Seinfeld", "Alien", "Spirited Away"], { time: "movie" }),
  customer("space and kitchens", ["The Bear", "Interstellar", "Firefly"]),
  // Anime fans
  customer("new fan", ["Attack on Titan", "Death Note", "Demon Slayer"], { experience: "few" }),
  customer("veteran", ["Monster", "Mushishi", "Cowboy Bebop"], { experience: "loads", time: "short" }),
  customer("veteran, long shows", ["Hunter x Hunter", "Fullmetal Alchemist: Brotherhood", "Gintama"], { experience: "loads", time: "haul" }),
  customer("film buff", ["Perfect Blue", "Akira", "Paprika"], { experience: "loads", time: "movie" }),
  customer("slice of life", ["Barakamon", "March Comes in Like a Lion", "Your Lie in April"], { experience: "loads" }),
  // Rules on the card
  customer("no gore, still tense", ["Sherlock", "Knives Out", "Only Murders in the Building"], { avoid: ["Gore", "Self-harm or suicide"] }),
  customer("dub only", ["Stranger Things", "Buffy the Vampire Slayer", "Supernatural"], { audio: "dub" }),
  customer("finished stories only", ["Lost", "Battlestar Galactica", "The Good Place"], { completeOnly: true }),
  customer("mood against favorites", ["Chernobyl", "The Handmaid's Tale", "Black Mirror"], { moods: ["Funny", "Feel-good"], time: "short" }),
  customer("mood with favorites", ["Peaky Blinders", "The Sopranos", "Ozark"], { moods: ["Crime", "Psychological"] }),
  // Harder to read
  customer("typos", ["braking bad", "strnger things", "the sopranoes"]),
  customer("less known", ["Halt and Catch Fire", "Patriot", "Detectorists"]),
  customer("abbreviations", ["GoT", "TLOU", "HIMYM"], { time: "short" }),
  customer("reality TV", ["Survivor", "The Traitors", "RuPaul's Drag Race"], { time: "short" }),
];
