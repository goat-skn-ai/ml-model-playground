from sklearn.preprocessing import StandardScaler
from sklearn.neighbors import KNeighborsClassifier, KNeighborsRegressor


def fit_model(rows):
    processor = StandardScaler() if scale else None
    values = X.iloc[rows].to_numpy()
    if processor:
        values = processor.fit_transform(values)
    estimator = KNeighborsRegressor if regression else KNeighborsClassifier
    model = estimator(n_neighbors=k, n_jobs=1).fit(values, y[rows])
    return processor, model


def transform(fitted, inputs):
    processor, _ = fitted
    return processor.transform(inputs) if processor else inputs


def predict_values(fitted, inputs):
    values = transform(fitted, inputs)
    model = fitted[1]
    # classification
    if binary:
        probability = model.predict_proba(values)[:, positive]
        # 동점이면 원본 클래스 번호가 작은 0을 선택한다.
        chosen = probability > threshold if positive else probability >= threshold
        return np.where(chosen, positive, 1 - positive), probability
    # end classification
    return model.predict(values), None


def predict(fitted, rows):
    return predict_values(fitted, X.iloc[rows].to_numpy())


def learned(fitted, rows):
    info = dict(rows=len(rows), features=list(X.columns), nodes=[], probes=[])
    examples = {
        'moons': [[0.5, 0.25], [0, 0], [1, 0.5]],
        'penguins': [[200], [240], [260], [300]],
    }
    # 다른 데이터는 같은 세 입력으로 비교한다. 정답은 사용하지 않는다.
    inputs = np.array(examples[dataset]) if dataset in examples else X.iloc[pool[:3]].to_numpy()
    distances, indices = fitted[1].kneighbors(transform(fitted, inputs))
    predictions, _ = predict_values(fitted, inputs)
    for point, predicted, dist, idx in zip(inputs, predictions, distances, indices):
        ids = rows[idx]
        neighbors = np.column_stack((ids + 1, dist, y[ids], X.iloc[ids]))
        info['probes'].append(dict(point=point.tolist(), prediction=predicted.item(),
                                   neighbors=neighbors.tolist()))
    print('예시 입력의 예측', predictions)
    # chart
    if dataset == 'moons':
        info['points'] = np.column_stack((X.iloc[rows], y[rows])).tolist()
        x, z = [-2, 3], [-2, 3]
        xx, zz = np.meshgrid(np.linspace(*x, 81), np.linspace(*z, 61))
        grid, _ = predict_values(fitted, np.column_stack((xx.ravel(), zz.ravel())))
        info['grid'] = grid.reshape(xx.shape).tolist()
    if dataset == 'penguins':
        info['outside'] = predictions[1:].tolist()
        add_line(info, fitted, rows)
    # end chart
    return info
