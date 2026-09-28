import { useQuizSession } from "./useQuizSession";
import { useKeyboardShortcuts } from "./useKeyboardShortcuts";
import SessionSidebar from "./SessionSidebar";
import EditorPane from "./EditorPane";
import { useCheckFeedback } from "../useCheckFeedback";
import type { QuizSet } from "../types/quiz-types";

type Props = {
    quizId: string;
    set: QuizSet;
};

const QuizSession = ({ quizId, set }: Props) => {
    const session = useQuizSession(quizId, set.questions);
    const { currentIndex, currentQuestion, total, goTo } = session;
    const feedback = useCheckFeedback(session, currentQuestion);

    function navigate(index: number) {
        if (index < 0 || index >= total) return;
        feedback.armNavigate();
        goTo(index);
    }

    const goPrev = () => navigate(currentIndex - 1);
    const goNext = () => navigate(currentIndex + 1);

    useKeyboardShortcuts({
        ArrowLeft: goPrev,
        ArrowRight: goNext,
        Enter: feedback.check,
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
                feedback={feedback}
                onNavigate={navigate}
            />
        </div>
    );
};

export default QuizSession;
