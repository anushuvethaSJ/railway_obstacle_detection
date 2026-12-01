from fastapi import APIRouter

router = APIRouter(prefix="/api/collision", tags=["collision_analysis"])


@router.get("/analysis")
def get_collision_analysis():
    # Phase 7 will plug in real calibrated train tracking + track geometry conflict analysis.
    return {
        "riskAssessment": "INSUFFICIENT DATA",
        "potentialConflictInfo": "Awaiting calibrated dual-camera train tracking and track geometry mapping.",
        "commonConflictPoint": None,
        "estimatedTimeToConflictSec": None,
        "dataFreshness": "MISSING",
        "lastEvaluatedAt": None,
        "activeTrains": [],
        "missingRequirements": [
            "Calibrated Camera A & Camera B train tracking",
            "Track geometry & common conflict point mapping",
        ],
    }
