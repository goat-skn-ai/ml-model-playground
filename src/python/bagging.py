import warnings
from sklearn.tree import DecisionTreeClassifier
from sklearn.ensemble import BaggingClassifier


def fit_model(rows):
    processor = make_processor()
    inputs = X.iloc[rows]
    values = processor.fit_transform(inputs) if processor else inputs.to_numpy()
    single = DecisionTreeClassifier(max_depth=depth, random_state=42).fit(values, y[rows])
    model = BaggingClassifier(estimator=DecisionTreeClassifier(max_depth=depth),
                              bootstrap=True, oob_score=True, random_state=42, **settings)
    # 채점할 트리가 없는 행은 아래에서 따로 센다. 0으로 나누는 안내만 거른다.
    with warnings.catch_warnings():
        warnings.filterwarnings('ignore', message='invalid value encountered in divide',
                                category=RuntimeWarning, module='sklearn.ensemble._bagging')
        model.fit(values, y[rows])
    return processor, model, single


def classify(probability):
    chosen = probability > threshold if positive else probability >= threshold
    return np.where(chosen, positive, 1 - positive)


def predict(fitted, rows):
    processor, model, single = fitted
    inputs = X.iloc[rows]
    values = processor.transform(inputs) if processor else inputs.to_numpy()
    single_pred = classify(single.predict_proba(values)[:, positive])
    total = np.zeros(len(rows))
    stages = []
    for count, tree in enumerate(model.estimators_, 1):
        total += tree.predict_proba(values)[:, positive]
        probability = total / count
        prediction = classify(probability)
        stages.append(float(np.mean(prediction == y[rows])))
    return prediction, probability, [single_pred], stages


def learned(fitted, rows):
    model = fitted[1]
    oob = model.oob_decision_function_
    valid = ~np.isnan(oob).any(axis=1)
    missing = int((~valid).sum())
    covered = accuracy_score(y[rows][valid], oob[valid].argmax(axis=1))
    print('채점 가능한 행의 OOB 정확도', covered, '제외한 행', missing, 'oob_score_', model.oob_score_)
    return dict(rows=len(rows), features=[], nodes=[], importance=[],
                oob=float(model.oob_score_), missing=missing, covered=float(covered))
