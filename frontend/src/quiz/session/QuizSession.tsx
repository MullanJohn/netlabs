import { useQuizSession } from "./useQuizSession";
import { useKeyboardShortcuts } from "./useKeyboardShortcuts";
import SessionSidebar from "./SessionSidebar";
import EditorPane from "./EditorPane";
import { canCheckAnswer } from "../answer";
import { useCheckFeedback } from "../useCheckFeedback";
import type { QuizSet } from "../types/quiz-types";

type Props = {
    quizId: string;
    set: QuizSet;
};

const QuizSession = ({ quizId, set }: Props) => {
    const session = useQuizSession(quizId, set.questions);
    const { currentIndex, currentQuestion, total, goTo, checkAnswer } = session;
    const currentResult = session.results[currentQuestion.id];
    const currentError = session.errors[currentQuestion.id];
    const feedback = useCheckFeedback(
        currentQuestion.id,
        currentResult,
        currentError,
    );

    function navigate(index: number) {
        if (index < 0 || index >= total) return;
        feedback.armNavigate();
        goTo(index);
    }

    const goPrev = () => navigate(currentIndex - 1);
    const goNext = () => navigate(currentIndex + 1);

    function checkCurrent() {
        const answer = session.answers[currentQuestion.id];
        const checking = session.checking[currentQuestion.id] === true;
        if (!canCheckAnswer(currentQuestion, answer, currentResult, checking)) {
            return;
        }
        feedback.armCheck(currentQuestion.id);
        checkAnswer(currentQuestion);
    }

    useKeyboardShortcuts({
        ArrowLeft: goPrev,
        ArrowRight: goNext,
        Enter: checkCurrent,
    });

    return (
        <div className="main">
            <SessionSidebar
                quizName={set.name}
                questions={session.questions}
                total={total}
                currentIndex={currentIndex}
                currentQuestion={currentQuestion}
                selectedCount={session.selectedCount}
                answeredKey={session.answeredKey}
                resetKey={session.resetKey}
                results={session.results}
                goTo={goTo}
                resetQuiz={session.resetQuiz}
            />
            <EditorPane
                session={session}
                set={set}
                liveMessage={feedback.liveMessage}
                onNavigate={navigate}
                onCheck={checkCurrent}
            />
        </div>
    );
};

export default QuizSession;
