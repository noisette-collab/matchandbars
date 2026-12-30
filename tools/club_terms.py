"""Word used on the site for a team's fan clubs (same in English and Spanish).

Spanish teams keep their own word (peña; penya for FC Barcelona and Espanyol), Argentine teams use
consulado, and every other team uses "supporters club". Keep in sync with places.js › clubWord().
"""

SPANISH = {"Barcelona", "Real Madrid", "Atlético Madrid", "Athletic Club", "Real Betis", "Real Sociedad", "Rayo Vallecano",
           "Sevilla", "Valencia", "Villarreal", "Espanyol"}
ARGENTINE = {"Boca Juniors", "River Plate"}


def club_word(team, plural=True, lang="en"):
    if team in ("Barcelona", "Espanyol"):
        return "penyes" if plural else "penya"
    if team in SPANISH:
        return "peñas" if plural else "peña"
    if team in ARGENTINE:
        return "consulados" if plural else "consulado"
    if lang == "es":
        return "peñas" if plural else "peña"
    return "supporters clubs" if plural else "supporters club"
