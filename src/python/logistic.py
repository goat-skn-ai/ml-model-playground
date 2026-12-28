import warnings
from sklearn.exceptions import ConvergenceWarning
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler

iterations = []
failed = []


def fit_model(rows):
    processor = make_processor()
    inputs = X.iloc[rows]
    values = processor.fit_transform(inputs) if processor else inputs.to_numpy()
    scaler = None if processor else StandardScaler()
    if scaler:
        values = scaler.fit_transform(values)
    model = LogisticRegression(**settings)
    with warnings.catch_warnings(record=True) as caught:
        warnings.simplefilter('always', ConvergenceWarning)
        model.fit(values, y[rows])
    iterations.append(int(model.n_iter_.max()))
    if any(issubclass(w.category, ConvergenceWarning) for w in caught):
        failed.append(len(iterations))
        print('반복 상한에 도달해 수렴하지 않았습니다.', len(iterations), '번째 학습')
    return processor, scaler, model


def predict(fitted, rows):
    processor, scaler, model = fitted
    inputs = X.iloc[rows]
    values = processor.transform(inputs) if processor else inputs.to_numpy()
    if scaler:
        values = scaler.transform(values)
    if binary:
        probability = model.predict_proba(values)[:, positive]
        chosen = probability > threshold if positive else probability >= threshold
        return np.where(chosen, positive, 1 - positive), probability
    return model.predict(values), None


def learned(fitted, rows):
    processor, scaler, model = fitted
    names = processor.get_feature_names_out() if processor else X.columns
    weights = model.coef_ if not binary or positive else -model.coef_
    intercepts = model.intercept_ if not binary or positive else -model.intercept_
    print('반복 횟수', iterations, '계수', weights, '절편', intercepts)
    info = dict(rows=len(rows), features=list(names), nodes=[], weights=weights.tolist(),
                biases=intercepts.tolist(), iterations=iterations.copy(), failed=failed.copy())
    # chart
    numeric_count = len(numbers) if processor else len(names)
    index = int(np.argmax(np.abs(weights[:, :numeric_count]).max(axis=0)))
    train = X.iloc[rows]
    key = names[index]
    fixed = train.median(numeric_only=True).to_dict()
    if processor:
        common = train[categories].mode().iloc[0]
        info['categories'] = common.tolist()
        fixed.update(common.to_dict())
    del fixed[key]
    info['fixed'] = fixed
    discrete = key in ('Pclass', 'SibSp', 'Parch')
    info['discrete'] = discrete
    column = train[key].dropna()
    axis = np.unique(column) if discrete else np.linspace(column.min(), column.max(), 101)
    sample = train.iloc[[0] * len(axis)].copy()
    for name, value in fixed.items():
        sample[name] = value
    sample[key] = axis
    values = processor.transform(sample) if processor else scaler.transform(sample.to_numpy())
    info['axis'] = index
    info['probabilities'] = np.column_stack((axis, model.predict_proba(values))).tolist()
    # end chart
    iterations.clear()
    failed.clear()
    return info
