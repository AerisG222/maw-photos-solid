import { describeRefusal, getRefusalMessage } from "../../_contexts/api/ApiError";
import {
    describeCategoryGroupsProblem,
    getRestrictionProblems
} from "../../_models/MediaRestrictionProblem";

/*
   Why something here was refused. The API's newer routes say so in a problem document, those
   for a category in a plain string, and choosing its groups with a list of reasons - which has
   the same one for each photo it is about.
*/
export const explain = (error: unknown) => {
    const problems = new Set(getRestrictionProblems(error).map(describeCategoryGroupsProblem));

    return problems.size > 0
        ? [...problems].join(" ")
        : (getRefusalMessage(error) ?? describeRefusal(error));
};
