from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVC


def fit_model(rows):
    scaler = StandardScaler()
    values = scaler.fit_transform(X.iloc[rows].to_numpy())
    model = SVC(random_state=42, **settings).fit(values, y[rows])
    return scaler, model


def predict(fitted, rows):
    scaler, model = fitted
    values = scaler.transform(X.iloc[rows].to_numpy())
    margin = model.decision_function(values) * (1 if positive else -1) if binary else None
    return model.predict(values), margin


def learned(fitted, rows):
    scaler, model = fitted
    print('서포트 벡터 수', model.n_support_)
    info = dict(rows=len(rows), features=list(X.columns), nodes=[],
                support=model.n_support_.tolist())
    # chart
    # 입력이 많으면 첫 두 열로만 별도 학습한다.
    values = scaler.transform(X.iloc[rows].to_numpy())[:, :2]
    if X.shape[1] > 2:
        model = SVC(random_state=42, **settings).fit(values, y[rows])
    raw = X.iloc[rows, :2].to_numpy()
    pad = np.ptp(raw, axis=0) * 0.05
    low, high = raw.min(axis=0) - pad, raw.max(axis=0) + pad
    info['bounds'] = np.column_stack((low, high)).tolist()
    a, b = np.meshgrid(*np.linspace(low, high, 81).T)
    mesh = (np.column_stack((a.ravel(), b.ravel())) - scaler.mean_[:2]) / scaler.scale_[:2]
    info['grid'] = model.predict(mesh).reshape(a.shape).tolist()
    info['points'] = np.column_stack((raw, y[rows])).tolist()
    info['vectors'] = raw[model.support_].tolist()
    # 다중 분류에서는 첫 두 종류의 일대일 경계에 대한 마진을 표시한다.
    model.decision_function_shape = 'ovo'
    margins = model.decision_function(mesh)
    if not binary:
        margins = margins[:, 0]
    info['margins'] = margins.reshape(a.shape).tolist()
    # end chart
    return info
