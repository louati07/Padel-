# Algorithme — Score de priorité de confirmation

Service : [`ai_service/scoring_service.py`](../ai_service/scoring_service.py) (micro-service
FastAPI, port 8000). Tests : [`ai_service/test_scoring_service.py`](../ai_service/test_scoring_service.py).

## 1. Décision aidée

Chaque matin, la réception d'un club voit plusieurs réservations **en attente** (`Pending`).
Elle doit décider lesquelles **confirmer tout de suite** et quels clients **appeler d'abord**.
Le score de priorité (0–100) répond à cette question à partir de l'historique du client et de
la proximité du créneau.

L'algorithme est **déterministe, borné et explicable** : pas de boîte noire, chaque point du
score est visible dans `details_calcul`.

## 2. Entrées

| Champ | Type | Bornes | Origine (calculée par le backend) |
| --- | --- | --- | --- |
| `reservation_id` | entier | ≥ 1 | Réservation à évaluer |
| `reservations_terminees` | entier | 0 – 1000 | Nombre de réservations `Completed` du client |
| `annulations` | entier | 0 – 1000 | Nombre de réservations `Cancelled` du client |
| `jours_avant_reservation` | entier | 0 – 365 | `max(0, date réservée − aujourd'hui)` en jours |
| `duree_heures` | décimal | 0 < x ≤ 12 | Durée du créneau en heures |

Une entrée hors bornes (ex. `annulations = -1`) est refusée par Pydantic avec un code **422**.

## 3. Formule

```
score_base            = 50
bonus_fidelite        = min(reservations_terminees × 5, 25)
penalite_annulations  = min(annulations × 10, 30)
bonus_urgence         = 15 si jours ≤ 1 ; 10 si jours ≤ 3 ; 5 si jours ≤ 7 ; 0 sinon
bonus_duree           = 5 si duree_heures ≥ 2 ; 0 sinon

score_brut = score_base + bonus_fidelite − penalite_annulations + bonus_urgence + bonus_duree
score      = clamp(score_brut, 0, 100)
```

Écriture mathématique :

$$
S = \min\Big(100,\ \max\big(0,\ 50 + \min(5t, 25) - \min(10a, 30) + U(j) + 5\cdot\mathbb{1}_{d \ge 2}\big)\Big)
$$

avec $t$ = réservations terminées, $a$ = annulations, $j$ = jours avant le créneau,
$d$ = durée en heures et $U(j) = 15$ si $j \le 1$, $10$ si $j \le 3$, $5$ si $j \le 7$, $0$ sinon.

## 4. Justification des coefficients

| Terme | Valeur | Justification |
| --- | --- | --- |
| Base | 50 | Un client sans historique est neutre : ni prioritaire, ni suspect. |
| Fidélité | +5 par réservation terminée, plafond +25 | La fidélité compte, mais elle ne doit pas effacer tout le reste (au bout de 5 réservations honorées le bonus est maximal). |
| Annulations | −10 par annulation, plafond −30 | Une annulation fait perdre un créneau au club : elle pèse **le double** d'une réservation honorée. Le plafond évite qu'un client soit bloqué à vie. |
| Urgence | jusqu'à +15 | Un créneau dans les 24 h doit être décidé maintenant, sinon il est perdu. |
| Durée | +5 si ≥ 2 h | Un créneau long rapporte plus au club. |
| Bornage 0–100 | `clamp` | Garantit un score toujours entre 0 et 100, même si les règles changent plus tard. Avec les plafonds actuels, la plage réelle est **20 à 95**. |

## 5. Niveaux et recommandations

| Score | `niveau` | `recommandation` | Couleur dans l'interface |
| --- | --- | --- | --- |
| ≥ 75 | `HAUTE` | « Confirmer immédiatement : client fiable et créneau proche. » | vert |
| 50 – 74 | `MOYENNE` | « Confirmer après un appel ou un SMS de rappel au client. » | orange |
| < 50 | `BASSE` | « Appeler le client avant de confirmer : risque d'annulation élevé. » | rouge |

## 6. Exemples calculés (vérifiés par les tests)

| Cas | terminées | annulations | jours | durée | Calcul | Score | Niveau |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Nominal | 3 | 1 | 2 | 1,5 | 50 + 15 − 10 + 10 + 0 | **65** | MOYENNE |
| Fidèle + urgent | 10 | 0 | 0 | 2 | 50 + 25 − 0 + 15 + 5 | **95** | HAUTE |
| Risqué + lointain | 0 | 5 | 30 | 1 | 50 + 0 − 30 + 0 + 0 | **20** | BASSE |
| Frontière 7 jours | 0 | 0 | 7 | 1 | 50 + 5 | **55** | MOYENNE |
| Frontière 8 jours | 0 | 0 | 8 | 1 | 50 + 0 | **50** | MOYENNE |
| Seed #13 (Ahmed, J+1, 2 h) | 2 | 0 | 1 | 2 | 50 + 10 + 15 + 5 | **80** | HAUTE |
| Seed #2 (Fatma, aujourd'hui, 2 h) | 0 | 0 | 0 | 2 | 50 + 15 + 5 | **70** | MOYENNE |
| Seed #12 (Karim, 2 annulations, J+3, 2 h) | 0 | 2 | 3 | 2 | 50 − 20 + 10 + 5 | **45** | BASSE |

Exemple d'appel :

```bash
curl -X POST http://localhost:8000/calculer-score \
  -H "Content-Type: application/json" \
  -d '{"reservation_id":1,"reservations_terminees":3,"annulations":1,"jours_avant_reservation":2,"duree_heures":1.5}'
```

```json
{
  "reservation_id": 1,
  "score_priorite": 65,
  "niveau": "MOYENNE",
  "recommandation": "Confirmer après un appel ou un SMS de rappel au client.",
  "details_calcul": {
    "score_base": 50,
    "bonus_fidelite": 15,
    "penalite_annulations": 10,
    "bonus_urgence": 10,
    "bonus_duree": 0,
    "score_brut": 65
  }
}
```

## 7. Intégration dans l'application

1. Le frontend demande `GET /api/reservations/{id}/score` au backend pour chaque réservation
   `Pending`.
2. Le backend compte les réservations terminées et annulées du client, calcule les jours et la
   durée, puis appelle `POST http://ai-service:8000/calculer-score` (délai maximal 3 s).
3. Si le service de scoring ne répond pas, le backend renvoie **503**
   « Service de scoring indisponible » et le frontend affiche un badge gris : le reste de
   l'application continue de fonctionner.

## 8. Limites

- Les coefficients sont fixés à la main (raisonnement métier), pas appris sur des données
  réelles : ils devraient être ajustés avec l'historique d'un vrai club.
- Le score ignore la météo (terrains extérieurs), l'heure du créneau et le montant de la
  réservation.
- Un nouveau client sans historique obtient au mieux 70 (MOYENNE) : il ne peut jamais être
  « HAUTE » avant d'avoir joué une fois.
- Le score est une **aide** : la décision finale reste au réceptionniste.
