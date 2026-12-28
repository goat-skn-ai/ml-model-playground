from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LogisticRegression
from sklearn.neighbors import KNeighborsClassifier
from sklearn.tree import DecisionTreeClassifier
from sklearn.ensemble import VotingClassifier


def fit_model(rows):
    processor = make_processor() if dataset == 'titanic' else StandardScaler()
    values = processor.fit_transform(X.iloc[rows])
    choices = dict(lr=LogisticRegression(max_iter=5000), knn=KNeighborsClassifier(n_neighbors=5),
                   dt=DecisionTreeClassifier(max_depth=4, random_state=42))
    model = VotingClassifier([(name, choices[name]) for name in members], voting=voting)
    model.fit(values, y[rows])
    return processor, model


def predict(fitted, rows, details=False):
    processor, model = fitted
    values = processor.transform(X.iloc[rows])
    prediction = model.predict(values)
    individual = np.array([m.predict(values) for m in model.estimators_])
    probability = MEAN_PROBABILITY
    records = []
    if details:
        votes = np.array([(individual == label).sum(axis=0) for label in labels]).T
        probs = np.array([m.predict_proba(values) for m in model.estimators_])
        means = DETAIL_MEAN
        totals = votes if voting == 'hard' else means
        for i, row in enumerate(rows):
            total = totals[i]
            hard = prediction[i] if voting == 'hard' else votes[i].argmax()
            soft = prediction[i] if voting == 'soft' else means[i].argmax()
            inputs = {key: None if pd.isna(v) else v for key, v in X.iloc[row].to_dict().items()}
            records.append(dict(index=int(row), inputs=inputs, actual=int(y[row]),
                                predictions=individual[:, i].tolist(), probabilities=probs[:, i].tolist(),
                                total=total.tolist(), hard=int(hard), soft=int(soft),
                                tie=bool((total == total.max()).sum() > 1)))
    return prediction, probability[:, positive] if binary and probability is not None else None, individual, records


def learned(fitted, rows):
    return dict(rows=len(rows), features=[], nodes=[], importance=[])
